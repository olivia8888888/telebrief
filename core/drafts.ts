// Reply drafting: prompt construction for the backend LLM, plus a
// deterministic template fallback so the approve-and-send loop still
// works with no LLM key configured (offline demos, network failures).

import type { ChatThread, ReplyDraft } from './types.ts';
import { toGlassesText } from './triage.ts';

/** Comfortable single-screen budget on the 576x288 display (see UI flow doc). */
export const DISPLAY_CHARS = 240;
/** Drafts stay short: readable at a glance, sendable without editing. */
export const MAX_DRAFT_CHARS = 280;

export function capDisplay(text: string, max = DISPLAY_CHARS): string {
  const clean = toGlassesText(text);
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 3).trimEnd() + '...';
}

function makeDraft(id: string, text: string, source: ReplyDraft['source']): ReplyDraft {
  const full = text.slice(0, MAX_DRAFT_CHARS);
  return { id, text: full, displayText: capDisplay(full), source };
}

/** Prompt pair handed to the LLM adapter on the backend. */
export function buildDraftPrompt(thread: ChatThread, me: string): { system: string; user: string } {
  const transcript = thread.messages
    .slice(-8)
    .map((m) => `${m.outgoing ? me : m.sender}: ${m.text}`)
    .join('\n');
  return {
    system: [
      'You draft short Telegram replies for the account owner.',
      'Return exactly 3 drafts, one per line, no numbering, no commentary.',
      'Each draft: at most 140 characters, plain text, ready to send as-is.',
      'Match the tone of the thread. Never invent facts, prices, or times',
      'that are not in the thread. Offer variety: agree / adjust / clarify.',
    ].join(' '),
    user: `Chat: ${thread.title}\nRecent messages:\n${transcript}\nDraft 3 replies for ${me}.`,
  };
}

/** Parse raw LLM output into drafts; tolerates numbering and blank lines. */
export function parseDrafts(raw: string): ReplyDraft[] {
  return raw
    .split('\n')
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*])\s*/, '').trim())
    .filter((line) => line.length > 0)
    .slice(0, 3)
    .map((text, i) => makeDraft(`ai-${i + 1}`, text, 'ai'));
}

const SCHEDULING = ['that works', 'move', 'reschedule', 'when', 'what time', 'friday', 'monday', 'meet'];
const REQUEST = ['can you send', 'please send', 'send me', 'share', 'forward'];

/** Offline fallback drafts, chosen by the shape of the last incoming message. */
export function templateDrafts(thread: ChatThread): ReplyDraft[] {
  const last = thread.messages[thread.messages.length - 1];
  const text = last && !last.outgoing ? last.text.toLowerCase() : '';
  let options: string[];
  if (SCHEDULING.some((w) => text.includes(w))) {
    options = ['That works for me.', 'Can we move it to tomorrow?', 'Let me check and confirm today.'];
  } else if (REQUEST.some((w) => text.includes(w))) {
    options = ['On it - sending today.', 'Give me an hour.', 'Can you share a bit more detail?'];
  } else if (text.includes('?')) {
    options = ['Yes, that works.', 'Not this time, sorry.', 'Let me think and reply today.'];
  } else {
    options = ['Got it, thanks.', 'Sounds good.', 'Let me check and reply today.'];
  }
  return options.map((text, i) => makeDraft(`tpl-${i + 1}`, text, 'template'));
}

export function dictatedDraft(transcript: string): ReplyDraft {
  return makeDraft('dictated-1', transcript.trim(), 'dictated');
}
