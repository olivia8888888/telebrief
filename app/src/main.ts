// TeleBrief glasses app — wired to the real Even Hub SDK.
//
// Screens render through the machine in core/state-machine.ts. List
// screens (digest, draft picker, confirm, channel list) use a native
// list container so a tap selects the tapped row; text screens use a
// text container. The page is rebuilt when the container kind changes
// (there is no list-item upgrade call in the SDK); text screens keep
// the cheap textContainerUpgrade fast path.
//
// Data comes from the backend (GET /digest, GET /thread/:id,
// POST /drafts, GET /channels, POST /send, POST /stt,
// POST /channels/save) on BACKEND_BASE. If the backend is unreachable,
// the app falls back to the seeded queue / template drafts / seeded
// briefs so the loop still runs — and logs the fallback loudly.
// BACKEND_BASE is the local dev backend; the production origin goes
// into app.json only once the backend is deployed (see BLOCKERS.md).

import {
  waitForEvenAppBridge,
  TextContainerProperty,
  ListContainerProperty,
  ListItemContainerProperty,
  CreateStartUpPageContainer,
  RebuildPageContainer,
  TextContainerUpgrade,
  AudioInputSource,
} from '@evenrealities/even_hub_sdk';
import { SessionMachine } from '../../core/state-machine.ts';
import { dictatedDraft, templateDrafts } from '../../core/drafts.ts';
import { seedThreads } from '../../core/mock-data.ts';
import { triageThreads } from '../../core/triage.ts';
import { MockLlmAdapter, MockTelegramAdapter } from '../../core/adapters.ts';
import { listChannelBriefs } from '../../core/pipeline.ts';
import { decodeGesture } from './events.ts';
import { screenFor } from './render.ts';
import type { ChannelBrief, ChatThread, ReplyDraft, SessionPlan } from '../../core/types.ts';

// TODO: from pairing config, never hard-coded for a real user.
const BACKEND_BASE = 'http://localhost:8787';

const bridge = await waitForEvenAppBridge();

async function fetchJson(path: string, init?: RequestInit, timeoutMs = 4000): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${BACKEND_BASE}${path}`, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} on ${path}`);
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

async function getJson(path: string): Promise<unknown> {
  return fetchJson(path);
}

async function postJson(path: string, body: unknown): Promise<unknown> {
  return fetchJson(
    path,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
  );
}

// Session queue: real backend first, seeded fallback if it is down.
let queue;
try {
  const plan = (await getJson('/digest')) as SessionPlan;
  queue = plan.queue;
  console.log(`[telebrief] digest from backend: ${queue.length} chats`);
} catch (err) {
  console.warn('[telebrief] backend /digest unreachable, using seeded queue', err);
  queue = triageThreads(seedThreads(Date.now()), 'me', Date.now());
}
const machine = new SessionMachine(queue);
machine.dispatch(queue.length > 0 ? 'OPEN' : 'EMPTY');

const mainContainer = new TextContainerProperty({
  xPosition: 0,
  yPosition: 0,
  width: 576,
  height: 288,
  borderWidth: 0,
  borderColor: 5,
  paddingLength: 4,
  containerID: 1,
  containerName: 'main',
  content: 'TeleBrief\nLoading your inbox...',
  isEventCapture: 1,
});

await bridge.createStartUpPageContainer(
  new CreateStartUpPageContainer({ containerTotalNum: 1, textObject: [mainContainer] }),
);

// Display writes are debounced: the BLE render queue is slow (the
// official asr template uses the same 120 ms pattern).
let renderTimer: number | null = null;
let lastRendered = '';
let currentKind: 'text' | 'list' | null = 'text';
function render(): void {
  if (renderTimer !== null) return;
  renderTimer = window.setTimeout(async () => {
    renderTimer = null;
    const screen = screenFor(machine);
    const items = screen.listItems;
    const body = screen.text ?? (items ?? []).join('\n');
    const content = screen.hint ? `${body}\n\n${screen.hint}` : body;
    const key = `${items ? 'list' : 'text'}:${content}`;
    if (key === lastRendered) return;
    lastRendered = key;
    try {
      if (items) {
        // Native list container (event capture) + a non-capture hint line
        // under it. The list is 240 px tall so the hint never overlaps
        // a row; the firmware scrolls the list when items overflow.
        await bridge.rebuildPageContainer(
          new RebuildPageContainer({
            containerTotalNum: 2,
            listObject: [
              new ListContainerProperty({
                xPosition: 0,
                yPosition: 0,
                width: 576,
                height: 240,
                borderWidth: 0,
                borderColor: 5,
                paddingLength: 4,
                containerID: 2,
                containerName: 'list',
                isEventCapture: 1,
                itemContainer: new ListItemContainerProperty({
                  itemCount: items.length,
                  itemWidth: 576,
                  isItemSelectBorderEn: 1,
                  itemName: items,
                }),
              }),
            ],
            textObject: [
              new TextContainerProperty({
                xPosition: 0,
                yPosition: 244,
                width: 576,
                height: 44,
                borderWidth: 0,
                borderColor: 5,
                paddingLength: 2,
                containerID: 3,
                containerName: 'hint',
                content: screen.hint,
                isEventCapture: 0,
              }),
            ],
          }),
        );
      } else if (currentKind === 'text') {
        await bridge.textContainerUpgrade(
          new TextContainerUpgrade({ containerID: 1, containerName: 'main', content }),
        );
      } else {
        await bridge.rebuildPageContainer(
          new RebuildPageContainer({
            containerTotalNum: 1,
            textObject: [
              new TextContainerProperty({
                xPosition: 0,
                yPosition: 0,
                width: 576,
                height: 288,
                borderWidth: 0,
                borderColor: 5,
                paddingLength: 4,
                containerID: 1,
                containerName: 'main',
                content,
                isEventCapture: 1,
              }),
            ],
          }),
        );
      }
      currentKind = items ? 'list' : 'text';
    } catch (err) {
      console.warn('[telebrief] render failed', err);
    }
  }, 120);
}

let pcmChunks: Uint8Array[] = [];

async function loadDrafts(): Promise<void> {
  const chat = machine.currentChat;
  if (!chat) return;
  let thread: ChatThread | undefined;
  try {
    thread = (await getJson(`/thread/${encodeURIComponent(chat.chatId)}`)) as ChatThread;
  } catch (err) {
    console.warn('[telebrief] backend /thread unreachable', err);
  }
  try {
    const { drafts } = (await postJson('/drafts', { chatId: chat.chatId })) as { drafts: ReplyDraft[] };
    machine.dispatch('DRAFTS_READY', { drafts });
  } catch (err) {
    console.warn('[telebrief] backend /drafts unreachable, using template drafts', err);
    const fallback = thread ?? seedThreads(Date.now()).find((t) => t.chatId === chat.chatId);
    machine.dispatch('DRAFTS_READY', { drafts: fallback ? templateDrafts(fallback) : [] });
  }
}

async function openChannels(): Promise<void> {
  try {
    const { briefs } = (await getJson('/channels')) as { briefs: ChannelBrief[] };
    machine.dispatch('OPEN_CHANNELS', { briefs });
  } catch (err) {
    console.warn('[telebrief] backend /channels unreachable, using seeded briefs', err);
    const briefs = await listChannelBriefs(new MockTelegramAdapter(Date.now()), new MockLlmAdapter());
    machine.dispatch('OPEN_CHANNELS', { briefs });
  }
}

async function startDictation(): Promise<void> {
  if (machine.state !== 'thread' && machine.state !== 'draftPicker') return;
  machine.dispatch('DICTATE_START');
  render();
  try {
    await bridge.audioControl(true, AudioInputSource.Glasses);
  } catch (err) {
    // The simulator has no microphone; capture stays empty and the STT
    // endpoint answers with its mock transcript. On real G2 hardware
    // this call opens the glasses mic.
    console.warn('[telebrief] audioControl(true) failed', err);
  }
}

async function stopDictationAndTranscribe(): Promise<void> {
  try {
    await bridge.audioControl(false);
  } catch (err) {
    console.warn('[telebrief] audioControl(false) failed', err);
  }
  const pcm = new Uint8Array(pcmChunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const chunk of pcmChunks) {
    pcm.set(chunk, offset);
    offset += chunk.length;
  }
  pcmChunks = [];
  try {
    const res = await fetch(`${BACKEND_BASE}/stt`, { method: 'POST', body: pcm });
    if (!res.ok) throw new Error(`HTTP ${res.status} on /stt`);
    const { transcript } = (await res.json()) as { transcript: string };
    machine.dispatch('DICTATE_DONE', { draft: dictatedDraft(transcript) });
  } catch (err) {
    console.warn('[telebrief] STT unreachable, back to drafts', err);
    machine.dispatch('BACK'); // STT unreachable: fall back to drafts
  }
}

async function doSend(): Promise<void> {
  const chat = machine.currentChat;
  const draft = machine.ctx.currentDraft;
  if (!chat || !draft) return;
  machine.dispatch('CONFIRM');
  render();
  try {
    await postJson('/send', { chatId: chat.chatId, text: draft.text });
    machine.dispatch('SEND_OK');
  } catch {
    machine.dispatch('SEND_FAIL', { error: 'backend unreachable' });
  }
}

async function saveChannelPost(): Promise<void> {
  const brief = machine.ctx.currentBrief;
  if (!brief) return;
  try {
    await postJson('/channels/save', { channelId: brief.channelId, postIndex: 0 });
    machine.dispatch('SAVE_POST', { postId: `${brief.channelId}:0` });
  } catch (err) {
    // No state change: the hint still says tap to save, so tapping
    // again retries.
    console.warn('[telebrief] channel save failed', err);
  }
}

async function onTap(): Promise<void> {
  switch (machine.state) {
    case 'digest':
      // Digest is a list screen; taps normally arrive as listTap with
      // an index. This is the fallback if the host only sends a plain
      // click: open the next chat in the queue.
      machine.dispatch('SELECT_CHAT');
      break;
    case 'thread':
      await loadDrafts();
      break;
    case 'dictating':
      await stopDictationAndTranscribe();
      break;
    case 'confirmSend':
      // List screen fallback: a plain tap means the first row, Send.
      await doSend();
      break;
    case 'sent':
      machine.dispatch('OPEN');
      break;
    case 'error':
      machine.dispatch('RETRY');
      break;
    case 'channelBrief':
      await saveChannelPost();
      break;
    case 'inboxZero':
      await openChannels();
      break;
    default:
      break;
  }
  render();
}

async function onListTap(index: number): Promise<void> {
  switch (machine.state) {
    case 'digest': {
      const items = machine.ctx.queue.slice(machine.ctx.index).map((c) => c.digestLine);
      if (index === items.length) {
        // Last row is the "Channels - digests" mode item.
        await openChannels();
      } else if (index >= 0 && index < items.length) {
        machine.dispatch('SELECT_CHAT', { index: machine.ctx.index + index });
      }
      break;
    }
    case 'draftPicker': {
      const drafts = machine.ctx.draftOptions ?? [];
      if (index >= 0 && index < drafts.length) {
        machine.dispatch('PICK_DRAFT', { draft: drafts[index] });
      } else if (index === drafts.length) {
        await startDictation();
      } else if (index === drafts.length + 1) {
        machine.dispatch('SKIP');
      }
      break;
    }
    case 'confirmSend':
      if (index === 0) await doSend();
      else if (index === 1) machine.dispatch('BACK');
      break;
    case 'channelList': {
      const briefs = machine.ctx.channelOptions ?? [];
      if (index === briefs.length) {
        // Last row is the "Back to digest" mode item.
        machine.dispatch('BACK');
      } else if (index >= 0 && index < briefs.length) {
        machine.dispatch('SELECT_CHANNEL', { brief: briefs[index] });
      }
      break;
    }
    default:
      break;
  }
  render();
}

const unsubscribe = bridge.onEvenHubEvent(async (event) => {
  const gesture = decodeGesture(event);
  switch (gesture.kind) {
    case 'audio':
      if (machine.state === 'dictating') pcmChunks.push(gesture.pcm);
      break;
    case 'doubleTap':
      // Root-level exit, per platform convention: always live, any state.
      await bridge.shutDownPageContainer(1);
      break;
    case 'exit':
      await bridge.audioControl(false);
      unsubscribe();
      break;
    case 'tap':
      await onTap();
      break;
    case 'listTap':
      await onListTap(gesture.index);
      break;
    case 'listScrollTop':
    case 'listScrollBottom':
      // The firmware moves the highlight; the app needs no state change.
      break;
    case 'longPress':
      // Long-press starts dictation from thread/draft screens.
      await startDictation();
      break;
    case 'scrollBottom':
      if (machine.state === 'thread') {
        machine.dispatch('SKIP');
        render();
      }
      break;
    case 'scrollTop':
      // One swipe = one step back. (Sequential ifs on a mutated state
      // double-fired here once: channelBrief BACK landed in
      // channelList, which the next if sent straight to digest.)
      if (machine.state === 'error') machine.dispatch('BACK');
      else if (machine.state === 'channelBrief') machine.dispatch('BACK');
      else if (machine.state === 'channelList') machine.dispatch('BACK');
      render();
      break;
    case 'none':
      break;
  }
});

render();
