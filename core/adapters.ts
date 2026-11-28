// Port interfaces between the core and the outside world.
// The backend implements these with real services; tests and the demo
// use the mock implementations below. The glasses app never sees them —
// it only talks HTTP to the backend.

import type { ChannelBrief, ChannelPost, ChatThread, ReplyDraft, SendReceipt } from './types.ts';
import { buildDraftPrompt, parseDrafts, templateDrafts } from './drafts.ts';
import { truncateLine } from './triage.ts';
import { seedChannelPosts, seedThreads } from './mock-data.ts';

export interface TelegramAdapter {
  /** Read the account's chats with unread messages (account mode) or
   *  chats the bot can see (bot mode fallback). */
  fetchThreads(): Promise<ChatThread[]>;
  fetchChannelPosts(): Promise<ChannelPost[]>;
  sendMessage(chatId: string, text: string): Promise<SendReceipt>;
  /** Save a channel post to the user's Saved Messages. */
  saveToSavedMessages(post: ChannelPost): Promise<void>;
}

export interface LlmAdapter {
  draftReplies(thread: ChatThread): Promise<ReplyDraft[]>;
  summarizeChannel(channelTitle: string, posts: ChannelPost[]): Promise<ChannelBrief>;
}

export interface SttAdapter {
  /** PCM s16le, 16 kHz, mono — exactly what the Even Hub SDK streams. */
  transcribe(pcm: Uint8Array): Promise<string>;
}

// ---------------------------------------------------------------- mocks

export class MockTelegramAdapter implements TelegramAdapter {
  private sent: SendReceipt[] = [];
  private now: number;
  constructor(now: number) {
    this.now = now;
  }
  async fetchThreads(): Promise<ChatThread[]> {
    return seedThreads(this.now);
  }
  async fetchChannelPosts(): Promise<ChannelPost[]> {
    return seedChannelPosts(this.now);
  }
  async sendMessage(chatId: string, text: string): Promise<SendReceipt> {
    const receipt = { chatId, messageId: `mock-${this.sent.length + 1}`, sentAt: Date.now() };
    this.sent.push(receipt);
    void text;
    return receipt;
  }
  async saveToSavedMessages(_post: ChannelPost): Promise<void> {}
  get sentMessages(): SendReceipt[] {
    return this.sent;
  }
}

/** Stands in for a real LLM: deterministic, offline, clearly labelled. */
export class MockLlmAdapter implements LlmAdapter {
  async draftReplies(thread: ChatThread): Promise<ReplyDraft[]> {
    // A real adapter sends buildDraftPrompt(thread) to the provider and
    // returns parseDrafts(response). The mock returns template drafts so
    // the loop is exercisable end to end with zero keys configured.
    void buildDraftPrompt;
    void parseDrafts;
    return templateDrafts(thread);
  }
  async summarizeChannel(channelTitle: string, posts: ChannelPost[]): Promise<ChannelBrief> {
    const lines = posts.slice(0, 3).map((p) => truncateLine(p.text));
    while (lines.length < 3) lines.push('(no more posts today)');
    return { channelId: posts[0]?.channelId ?? 'unknown', title: channelTitle, lines };
  }
}

export class MockSttAdapter implements SttAdapter {
  async transcribe(_pcm: Uint8Array): Promise<string> {
    return 'Friday 3pm works for me, see you there.';
  }
}
