// Core test suite — plain node, no test framework dependency.
// Run: npm test   (node tests/run-tests.ts)

import assert from 'node:assert/strict';
import { MAX_DIGEST_ITEMS, MAX_LINE_CHARS, digestLine, planSession, triageThreads } from '../core/triage.ts';
import { buildDraftPrompt, capDisplay, parseDrafts, templateDrafts } from '../core/drafts.ts';
import { SessionMachine } from '../core/state-machine.ts';
import { MockLlmAdapter, MockSttAdapter, MockTelegramAdapter } from '../core/adapters.ts';
import { briefForChannel, listChannelBriefs, startSession } from '../core/pipeline.ts';
import { seedThreads } from '../core/mock-data.ts';

const NOW = Date.UTC(2026, 10, 23, 8, 0, 0);
let passed = 0;
function ok(name: string, fn: () => void | Promise<void>): Promise<void> {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed += 1;
      console.log(`ok - ${name}`);
    });
}

await ok('triage ranks the pinned question-with-deadline DM first', () => {
  const queue = triageThreads(seedThreads(NOW), 'me', NOW);
  assert.equal(queue[0].chatId, 'chat-anna');
  assert.equal(queue[0].urgency, 'now');
  assert.ok(queue[0].signals.asksQuestion);
});

await ok('triage excludes channels and read chats', () => {
  const queue = triageThreads(seedThreads(NOW), 'me', NOW);
  assert.ok(queue.every((c) => c.kind !== 'channel'));
  assert.equal(queue.length, 3);
});

await ok('every digest line fits the list container (<=63 chars, ASCII)', () => {
  const queue = triageThreads(seedThreads(NOW), 'me', NOW);
  for (const chat of queue) {
    assert.ok(chat.digestLine.length <= MAX_LINE_CHARS, chat.digestLine);
    assert.ok(/^[\x20-\x7E]*$/.test(chat.digestLine), chat.digestLine);
  }
  const long = digestLine('A very long group title that goes on and on', 'x'.repeat(200));
  assert.ok(long.length <= MAX_LINE_CHARS);
  assert.ok(queue.length <= MAX_DIGEST_ITEMS);
});

await ok('session plan keeps the 30-second promise math honest', () => {
  const queue = triageThreads(seedThreads(NOW), 'me', NOW);
  const plan = planSession(queue);
  assert.equal(plan.perChatSeconds, 7);
  assert.equal(plan.chatsIn30Seconds, Math.min(3, 4));
  assert.equal(plan.totalSeconds, 21);
});

await ok('template drafts: 3 options, short, sendable as-is', () => {
  const drafts = templateDrafts(seedThreads(NOW)[0]);
  assert.equal(drafts.length, 3);
  for (const d of drafts) {
    assert.ok(d.text.length <= 64, d.text);
    assert.equal(d.source, 'template');
  }
});

await ok('LLM draft parsing tolerates numbering and blanks', () => {
  const drafts = parseDrafts('1. Friday works.\n\n2) Let me check.\n- Third option\n');
  assert.equal(drafts.length, 3);
  assert.equal(drafts[0].text, 'Friday works.');
  assert.equal(drafts[0].source, 'ai');
});

await ok('draft prompt carries thread context and the no-invention rule', () => {
  const { system, user } = buildDraftPrompt(seedThreads(NOW)[0], 'me');
  assert.ok(system.includes('Never invent facts'));
  assert.ok(user.includes('Anna'));
});

await ok('display cap truncates to the single-screen budget', () => {
  assert.ok(capDisplay('y'.repeat(500)).length <= 240);
});

await ok('state machine: full happy path digest -> send -> next -> inbox zero', async () => {
  const telegram = new MockTelegramAdapter(NOW);
  const { machine } = await startSession(telegram, 'me', NOW);
  assert.equal(machine.state, 'digest');
  machine.dispatch('SELECT_CHAT');
  assert.equal(machine.state, 'thread');
  assert.equal(machine.currentChat?.chatId, 'chat-anna');
  machine.dispatch('DRAFTS_READY');
  const drafts = templateDrafts(seedThreads(NOW)[0]);
  machine.dispatch('PICK_DRAFT', { draft: drafts[0] });
  assert.equal(machine.state, 'confirmSend');
  machine.dispatch('CONFIRM');
  const receipt = await telegram.sendMessage('chat-anna', machine.ctx.currentDraft!.text);
  assert.ok(receipt.messageId);
  machine.dispatch('SEND_OK');
  assert.equal(machine.state, 'sent');
  assert.equal(machine.ctx.sentCount, 1);
  machine.dispatch('OPEN');
  assert.equal(machine.state, 'digest');
  assert.equal(machine.currentChat?.chatId, 'chat-studio');
  machine.dispatch('SELECT_CHAT');
  machine.dispatch('SKIP');
  assert.equal(machine.currentChat?.chatId, 'chat-mum');
  machine.dispatch('SELECT_CHAT');
  machine.dispatch('SKIP');
  assert.equal(machine.state, 'inboxZero');
  assert.equal(machine.ctx.skippedCount, 2);
});

await ok('state machine: dictation path reaches confirmSend with the transcript', async () => {
  const stt = new MockSttAdapter();
  const { machine } = await startSession(new MockTelegramAdapter(NOW), 'me', NOW);
  machine.dispatch('SELECT_CHAT');
  machine.dispatch('DICTATE_START');
  assert.equal(machine.state, 'dictating');
  const transcript = await stt.transcribe(new Uint8Array(3200));
  const { dictatedDraft } = await import('../core/drafts.ts');
  machine.dispatch('DICTATE_DONE', { draft: dictatedDraft(transcript) });
  assert.equal(machine.state, 'confirmSend');
  assert.equal(machine.ctx.currentDraft?.source, 'dictated');
});

await ok('state machine: send failure lands in error and can retry', async () => {
  const { machine } = await startSession(new MockTelegramAdapter(NOW), 'me', NOW);
  machine.dispatch('SELECT_CHAT');
  machine.dispatch('DRAFTS_READY');
  machine.dispatch('PICK_DRAFT', { draft: templateDrafts(seedThreads(NOW)[0])[0] });
  machine.dispatch('CONFIRM');
  machine.dispatch('SEND_FAIL', { error: 'network down' });
  assert.equal(machine.state, 'error');
  assert.equal(machine.ctx.lastError, 'network down');
  machine.dispatch('RETRY');
  assert.equal(machine.state, 'sending');
});

await ok('state machine: invalid transitions throw', async () => {
  const { machine } = await startSession(new MockTelegramAdapter(NOW), 'me', NOW);
  assert.throws(() => machine.dispatch('CONFIRM'), /Invalid transition/);
});

await ok('channel briefs: one brief per channel, 3 lines, each <= 63 chars', async () => {
  const telegram = new MockTelegramAdapter(NOW);
  const llm = new MockLlmAdapter();
  const briefs = await listChannelBriefs(telegram, llm);
  assert.equal(briefs.length, 2);
  for (const brief of briefs) {
    assert.equal(brief.lines.length, 3);
    for (const line of brief.lines) assert.ok(line.length <= 63, line);
  }
  const one = await briefForChannel(telegram, llm, 'ch-dubai');
  assert.equal(one?.title, 'Dubai Events');
});

await ok('state machine: SELECT_CHAT with an index opens that chat (list tap)', async () => {
  const { machine } = await startSession(new MockTelegramAdapter(NOW), 'me', NOW);
  machine.dispatch('SELECT_CHAT', { index: 2 });
  assert.equal(machine.state, 'thread');
  assert.equal(machine.currentChat?.chatId, 'chat-mum');
  const again = (await startSession(new MockTelegramAdapter(NOW), 'me', NOW)).machine;
  assert.throws(() => again.dispatch('SELECT_CHAT', { index: 9 }), /out of range/);
});

await ok('state machine: DRAFTS_READY stores the fetched drafts for the picker', async () => {
  const { machine } = await startSession(new MockTelegramAdapter(NOW), 'me', NOW);
  machine.dispatch('SELECT_CHAT');
  const drafts = templateDrafts(seedThreads(NOW)[0]);
  machine.dispatch('DRAFTS_READY', { drafts });
  assert.equal(machine.ctx.draftOptions?.length, 3);
  assert.equal(machine.ctx.draftOptions?.[0].text, drafts[0].text);
});

await ok('state machine: OPEN_CHANNELS stores briefs; SAVE_POST flips the saved hint', async () => {
  const { machine } = await startSession(new MockTelegramAdapter(NOW), 'me', NOW);
  const briefs = await listChannelBriefs(new MockTelegramAdapter(NOW), new MockLlmAdapter());
  machine.dispatch('OPEN_CHANNELS', { briefs });
  assert.equal(machine.state, 'channelList');
  assert.equal(machine.ctx.channelOptions?.length, 2);
  machine.dispatch('SELECT_CHANNEL', { brief: briefs[0] });
  machine.dispatch('SAVE_POST', { postId: `${briefs[0].channelId}:0` });
  assert.ok(machine.ctx.savedPostIds.includes(`${briefs[0].channelId}:0`));
});

await ok('events: long-press decodes (SDK 0.0.14+ sysEvent), release is ignored', async () => {
  const { decodeGesture } = await import('../app/src/events.ts');
  assert.equal(decodeGesture({ sysEvent: { eventType: 9 } }).kind, 'longPress');
  assert.equal(decodeGesture({ sysEvent: { eventType: 10 } }).kind, 'none');
  // A bare sysEvent with no eventType is still a tap (CLICK_EVENT = 0 trap).
  assert.equal(decodeGesture({ sysEvent: {} }).kind, 'tap');
});

await ok('events: listEvent carries the tapped row index; plain clicks stay taps', async () => {
  const { decodeGesture } = await import('../app/src/events.ts');
  const tap = decodeGesture({ listEvent: { currentSelectItemIndex: 2 } });
  assert.equal(tap.kind, 'listTap');
  if (tap.kind === 'listTap') assert.equal(tap.index, 2);
  const scroll = decodeGesture({ listEvent: { eventType: 2, currentSelectItemIndex: 1 } });
  assert.equal(scroll.kind, 'listScrollBottom');
  assert.equal(decodeGesture({ sysEvent: { eventType: 0 } }).kind, 'tap');
});

await ok('render: thread screen keeps the title on its own line', async () => {
  const { screenFor } = await import('../app/src/render.ts');
  const { machine } = await startSession(new MockTelegramAdapter(NOW), 'me', NOW);
  machine.dispatch('SELECT_CHAT');
  const screen = screenFor(machine);
  assert.ok(screen.text?.startsWith('Anna\n'), screen.text);
  assert.ok(!screen.text?.includes('AnnaCan'), screen.text);
});

await ok('render: channel list ends with a Back to digest row', async () => {
  const { screenFor } = await import('../app/src/render.ts');
  const { machine } = await startSession(new MockTelegramAdapter(NOW), 'me', NOW);
  const briefs = await listChannelBriefs(new MockTelegramAdapter(NOW), new MockLlmAdapter());
  machine.dispatch('OPEN_CHANNELS', { briefs });
  const screen = screenFor(machine);
  assert.equal(screen.listItems?.[screen.listItems.length - 1], 'Back to digest');
  machine.dispatch('SELECT_CHANNEL', { brief: briefs[0] });
  machine.dispatch('BACK');
  assert.equal(machine.state, 'channelList');
  machine.dispatch('BACK');
  assert.equal(machine.state, 'digest');
});

console.log(`\n${passed} tests passed`);
