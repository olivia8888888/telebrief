// Deterministic triage: rank unread chats by urgency so the glasses can
// present a "handle these first" queue that fits a 30-second session.
// Pure functions, no I/O. The LLM never decides ordering — this does.

import type { ChatThread, SessionPlan, TriageSignals, TriagedChat, Urgency } from './types.ts';

/** Glasses list container hard limit: 20 items x 63 bytes.
 *  (The simulator/firmware rejects list items over 63 bytes — a 64-char
 *  digest line fails the whole page rebuild. ASCII only, so bytes =
 *  chars here.) */
export const MAX_DIGEST_ITEMS = 20;
export const MAX_LINE_CHARS = 63;

const DEADLINE_WORDS = [
  'today', 'tomorrow', 'tonight', 'asap', 'urgent', 'deadline',
  'this morning', 'this afternoon', 'by friday', 'by monday', 'eod',
];

/** Keep glasses-bound text inside the firmware glyph set: plain ASCII. */
export function toGlassesText(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncateLine(text: string, max = MAX_LINE_CHARS): string {
  const clean = toGlassesText(text);
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 3).trimEnd() + '...';
}

/** One list line: `Anna - "Can we move to Fri?"` — always <= 63 chars (firmware limit). */
export function digestLine(title: string, latestText: string): string {
  return truncateLine(`${title} - "${latestText}"`);
}

export function analyzeSignals(thread: ChatThread, me: string, now: number): TriageSignals {
  const last = thread.messages[thread.messages.length - 1];
  const latestText = last && !last.outgoing ? last.text : '';
  const lower = latestText.toLowerCase();
  const ageMinutes = last ? Math.max(0, Math.round((now - last.sentAt) / 60000)) : 0;
  return {
    mentionsMe: lower.includes('@' + me.toLowerCase()) || lower.includes(me.toLowerCase()),
    asksQuestion: latestText.includes('?'),
    hasDeadlineWord: DEADLINE_WORDS.some((w) => lower.includes(w)),
    waitingOnMe: Boolean(last && !last.outgoing),
    ageMinutes,
  };
}

export function scoreThread(thread: ChatThread, signals: TriageSignals): number {
  let score = 0;
  if (signals.waitingOnMe) score += 20;
  if (signals.mentionsMe) score += 30;
  if (signals.asksQuestion) score += 25;
  if (signals.hasDeadlineWord) score += 20;
  if (thread.kind === 'dm') score += 10;
  if (thread.pinned) score += 15;
  if (signals.ageMinutes <= 60) score += 10;
  else if (signals.ageMinutes <= 360) score += 5;
  score += Math.min(thread.unreadCount, 5);
  return score;
}

export function urgencyFor(score: number): Urgency {
  if (score >= 60) return 'now';
  if (score >= 35) return 'today';
  return 'later';
}

/**
 * Build the reply queue. Channels are excluded on purpose: they are read
 * in channel-digest mode, never replied to from the triage queue.
 */
export function triageThreads(threads: ChatThread[], me: string, now: number): TriagedChat[] {
  return threads
    .filter((t) => t.kind !== 'channel' && t.unreadCount > 0)
    .map((t) => {
      const signals = analyzeSignals(t, me, now);
      const score = scoreThread(t, signals);
      const last = t.messages[t.messages.length - 1];
      const latestText = last && !last.outgoing ? last.text : '';
      return {
        chatId: t.chatId,
        title: t.title,
        kind: t.kind,
        urgency: urgencyFor(score),
        score,
        signals,
        digestLine: digestLine(t.title, latestText),
        latestText,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_DIGEST_ITEMS);
}

/** Seconds budget model behind the "30-second inbox" promise. */
export const PER_CHAT_SECONDS = 7; // open 1 + read 3 + pick draft 2 + confirm 1

export function planSession(queue: TriagedChat[]): SessionPlan {
  return {
    queue,
    perChatSeconds: PER_CHAT_SECONDS,
    chatsIn30Seconds: Math.min(queue.length, Math.floor(30 / PER_CHAT_SECONDS)),
    totalSeconds: queue.length * PER_CHAT_SECONDS,
  };
}
