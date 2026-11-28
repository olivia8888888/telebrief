// TeleBrief core types — platform-independent.
// No imports from the Even Hub SDK, Telegram, or any LLM/STT provider.
// Everything the glasses app and the backend need from the core is
// expressed with these plain types.

export type ChatKind = 'dm' | 'group' | 'channel';

export type Urgency = 'now' | 'today' | 'later';

export interface TgMessage {
  id: string;
  chatId: string;
  sender: string;
  /** Display name of the sender; "me" is the account owner. */
  text: string;
  /** Epoch milliseconds. */
  sentAt: number;
  outgoing: boolean;
}

export interface ChatThread {
  chatId: string;
  title: string;
  kind: ChatKind;
  unreadCount: number;
  /** Oldest first, newest last. */
  messages: TgMessage[];
  /** The user picked this chat in settings (Track 01 brief: "chats you pick"). */
  pinned?: boolean;
}

export interface TriageSignals {
  mentionsMe: boolean;
  asksQuestion: boolean;
  hasDeadlineWord: boolean;
  /** Last message is incoming and the thread is waiting on the owner. */
  waitingOnMe: boolean;
  ageMinutes: number;
}

export interface TriagedChat {
  chatId: string;
  title: string;
  kind: ChatKind;
  urgency: Urgency;
  score: number;
  signals: TriageSignals;
  /** One line for the glasses list container. ASCII only, <= 64 chars. */
  digestLine: string;
  /** Latest incoming message text (what the user would reply to). */
  latestText: string;
}

export type DraftSource = 'ai' | 'template' | 'dictated';

export interface ReplyDraft {
  id: string;
  /** Full draft text (sent as-is when approved). */
  text: string;
  /** Truncated rendering for the 576x288 screen. */
  displayText: string;
  source: DraftSource;
}

export interface ChannelPost {
  channelId: string;
  channelTitle: string;
  text: string;
  sentAt: number;
}

export interface ChannelBrief {
  channelId: string;
  title: string;
  /** Exactly 3 lines, ASCII, each <= 64 chars. */
  lines: string[];
}

export interface SessionPlan {
  queue: TriagedChat[];
  /** Estimated seconds to fully process one chat (open, read, pick, send). */
  perChatSeconds: number;
  /** How many queued chats fit inside the 30-second triage promise. */
  chatsIn30Seconds: number;
  /** Estimated seconds to clear the whole queue. */
  totalSeconds: number;
}

export interface SendReceipt {
  chatId: string;
  messageId: string;
  sentAt: number;
}
