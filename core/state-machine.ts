// Session state machine for one TeleBrief sitting.
// The glasses app renders `machine.state`; every user gesture becomes a
// `dispatch(...)`. Invalid transitions throw, so UI bugs surface in tests
// instead of on the glasses.
//
// Index semantics: `ctx.index` points at the chat currently open (or, in
// `digest` state, the next chat to open). SEND_OK and SKIP advance it.
//
// Gesture mapping (see docs/glasses-ui-flow.md):
//   swipe        -> move inside a list (native list container, no event here)
//   tap          -> SELECT_CHAT / PICK_DRAFT / CONFIRM / SAVE_POST ...
//   double-tap   -> EXIT (platform convention: root-level exit, always live)
//   long-press   -> DICTATE_START (from thread or draft picker)

import type { ChannelBrief, ReplyDraft, TriagedChat } from './types.ts';

export type SessionState =
  | 'idle'
  | 'digest'
  | 'thread'
  | 'draftPicker'
  | 'dictating'
  | 'confirmSend'
  | 'sending'
  | 'sent'
  | 'channelList'
  | 'channelBrief'
  | 'inboxZero'
  | 'error'
  | 'closed';

export type SessionEvent =
  | 'OPEN'
  | 'EMPTY'
  | 'SELECT_CHAT'
  | 'DRAFTS_READY'
  | 'PICK_DRAFT'
  | 'DICTATE_START'
  | 'DICTATE_DONE'
  | 'CONFIRM'
  | 'SEND_OK'
  | 'SEND_FAIL'
  | 'RETRY'
  | 'SKIP'
  | 'OPEN_CHANNELS'
  | 'SELECT_CHANNEL'
  | 'SAVE_POST'
  | 'BACK'
  | 'EXIT';

const TRANSITIONS: Record<SessionState, Partial<Record<SessionEvent, SessionState>>> = {
  idle: { OPEN: 'digest', EMPTY: 'inboxZero', EXIT: 'closed' },
  digest: { SELECT_CHAT: 'thread', OPEN_CHANNELS: 'channelList', EXIT: 'closed' },
  thread: { DRAFTS_READY: 'draftPicker', DICTATE_START: 'dictating', SKIP: 'digest', BACK: 'digest', EXIT: 'closed' },
  draftPicker: { PICK_DRAFT: 'confirmSend', DICTATE_START: 'dictating', SKIP: 'digest', BACK: 'thread', EXIT: 'closed' },
  dictating: { DICTATE_DONE: 'confirmSend', BACK: 'draftPicker', EXIT: 'closed' },
  confirmSend: { CONFIRM: 'sending', BACK: 'draftPicker', EXIT: 'closed' },
  sending: { SEND_OK: 'sent', SEND_FAIL: 'error' },
  sent: { OPEN: 'digest', EMPTY: 'inboxZero', OPEN_CHANNELS: 'channelList', EXIT: 'closed' },
  channelList: { SELECT_CHANNEL: 'channelBrief', BACK: 'digest', EXIT: 'closed' },
  channelBrief: { SAVE_POST: 'channelBrief', BACK: 'channelList', EXIT: 'closed' },
  inboxZero: { OPEN_CHANNELS: 'channelList', EXIT: 'closed' },
  error: { RETRY: 'sending', BACK: 'draftPicker', EXIT: 'closed' },
  closed: {},
};

export interface SessionContext {
  queue: TriagedChat[];
  /** Chat currently open / next to open. Equals queue.length when done. */
  index: number;
  currentDraft: ReplyDraft | null;
  currentBrief: ChannelBrief | null;
  /** Drafts fetched for the open thread (backend /drafts, or local template fallback). */
  draftOptions: ReplyDraft[] | null;
  /** Briefs fetched for the channel list (backend GET /channels). */
  channelOptions: ChannelBrief[] | null;
  savedPostIds: string[];
  lastError: string | null;
  sentCount: number;
  skippedCount: number;
}

export class SessionMachine {
  state: SessionState = 'idle';
  ctx: SessionContext = {
    queue: [],
    index: 0,
    currentDraft: null,
    currentBrief: null,
    draftOptions: null,
    channelOptions: null,
    savedPostIds: [],
    lastError: null,
    sentCount: 0,
    skippedCount: 0,
  };

  constructor(queue: TriagedChat[] = []) {
    this.ctx.queue = queue;
  }

  get currentChat(): TriagedChat | null {
    return this.ctx.queue[this.ctx.index] ?? null;
  }

  /** Chats still waiting after the current one. */
  get remaining(): number {
    return Math.max(0, this.ctx.queue.length - this.ctx.index - 1);
  }

  get queueDone(): boolean {
    return this.ctx.index >= this.ctx.queue.length;
  }

  dispatch(
    event: SessionEvent,
    payload?: {
      draft?: ReplyDraft;
      brief?: ChannelBrief;
      error?: string;
      postId?: string;
      /** SELECT_CHAT: queue position to open (list tap). Defaults to ctx.index. */
      index?: number;
      /** DRAFTS_READY: drafts fetched for the open thread. */
      drafts?: ReplyDraft[];
      /** OPEN_CHANNELS: briefs fetched for the channel list. */
      briefs?: ChannelBrief[];
    },
  ): SessionState {
    const tableNext = TRANSITIONS[this.state][event];
    if (!tableNext) {
      throw new Error(`Invalid transition: ${event} in state ${this.state}`);
    }
    let next = tableNext;
    switch (event) {
      case 'SELECT_CHAT':
        if (this.queueDone) throw new Error('SELECT_CHAT with an exhausted queue');
        if (payload?.index !== undefined) {
          if (payload.index < 0 || payload.index >= this.ctx.queue.length) {
            throw new Error(`SELECT_CHAT index out of range: ${payload.index}`);
          }
          this.ctx.index = payload.index;
        }
        break;
      case 'DRAFTS_READY':
        // A fresh thread has no drafts yet; keep the previous list cleared
        // so the picker never shows another chat's drafts.
        this.ctx.draftOptions = payload?.drafts ?? null;
        break;
      case 'OPEN_CHANNELS':
        if (payload?.briefs) this.ctx.channelOptions = payload.briefs;
        break;
      case 'OPEN':
        // From `sent`, OPEN with an exhausted queue means inbox zero.
        if (this.state === 'sent' && this.queueDone) {
          this.state = 'inboxZero';
          return this.state;
        }
        break;
      case 'PICK_DRAFT':
      case 'DICTATE_DONE':
        if (!payload?.draft) throw new Error(`${event} requires a draft payload`);
        this.ctx.currentDraft = payload.draft;
        break;
      case 'SELECT_CHANNEL':
        if (!payload?.brief) throw new Error('SELECT_CHANNEL requires a brief payload');
        this.ctx.currentBrief = payload.brief;
        break;
      case 'SAVE_POST':
        if (payload?.postId) this.ctx.savedPostIds.push(payload.postId);
        break;
      case 'SEND_OK':
        this.ctx.sentCount += 1;
        this.ctx.currentDraft = null;
        this.ctx.index += 1; // advance past the chat just handled
        break;
      case 'SEND_FAIL':
        this.ctx.lastError = payload?.error ?? 'send failed';
        break;
      case 'SKIP':
        this.ctx.skippedCount += 1;
        this.ctx.currentDraft = null;
        this.ctx.index += 1; // advance past the skipped chat
        if (this.queueDone) next = 'inboxZero';
        break;
    }
    this.state = next;
    return this.state;
  }
}
