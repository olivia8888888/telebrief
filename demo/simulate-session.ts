// Simulates one full TeleBrief sitting against the mock adapters and
// prints the transcript the demo video will follow. Run: npm run demo

import { MockLlmAdapter, MockSttAdapter, MockTelegramAdapter } from '../core/adapters.ts';
import { dictatedDraft } from '../core/drafts.ts';
import { briefForChannel, startSession } from '../core/pipeline.ts';

const NOW = Date.now();
const telegram = new MockTelegramAdapter(NOW);
const llm = new MockLlmAdapter();
const stt = new MockSttAdapter();

const { plan, machine } = await startSession(telegram, 'me', NOW);
console.log('TeleBrief session (mock data)');
console.log(`Unread queue: ${plan.queue.length} chats, ~${plan.totalSeconds}s to clear, ${plan.chatsIn30Seconds} inside 30s\n`);
for (const chat of plan.queue) {
  console.log(`  [${chat.urgency}] ${chat.digestLine}  (score ${chat.score})`);
}
console.log('');

// Chat 1: approve an AI draft with one tap.
machine.dispatch('SELECT_CHAT');
console.log(`> Open: ${machine.currentChat?.title}`);
const thread1 = (await telegram.fetchThreads()).find((t) => t.chatId === machine.currentChat?.chatId)!;
const drafts = await llm.draftReplies(thread1);
machine.dispatch('DRAFTS_READY');
drafts.forEach((d, i) => console.log(`  draft ${i + 1} [${d.source}]: ${d.text}`));
machine.dispatch('PICK_DRAFT', { draft: drafts[0] });
console.log(`> Confirm send: "${machine.ctx.currentDraft?.text}"`);
machine.dispatch('CONFIRM');
const receipt = await telegram.sendMessage(thread1.chatId, machine.ctx.currentDraft!.text);
machine.dispatch('SEND_OK');
console.log(`> Sent (${receipt.messageId}). Next chat loads automatically.\n`);

// Chat 2: dictate a reply instead.
machine.dispatch('OPEN');
machine.dispatch('SELECT_CHAT');
console.log(`> Open: ${machine.currentChat?.title}`);
machine.dispatch('DICTATE_START');
const transcript = await stt.transcribe(new Uint8Array(16000));
console.log(`> Dictated: "${transcript}"`);
machine.dispatch('DICTATE_DONE', { draft: dictatedDraft(transcript) });
machine.dispatch('CONFIRM');
const thread2 = machine.currentChat!;
await telegram.sendMessage(thread2.chatId, machine.ctx.currentDraft!.text);
machine.dispatch('SEND_OK');
console.log('> Sent. One chat left - skip it.\n');

// Chat 3: skip.
machine.dispatch('OPEN');
machine.dispatch('SELECT_CHAT');
machine.dispatch('SKIP');
console.log(`> State: ${machine.state} (sent ${machine.ctx.sentCount}, skipped ${machine.ctx.skippedCount})`);

// Channel digest.
const brief = await briefForChannel(telegram, llm, 'ch-product');
console.log(`\nChannel brief - ${brief?.title}:`);
brief?.lines.forEach((line) => console.log(`  ${line}`));
console.log('\nSession complete.');
