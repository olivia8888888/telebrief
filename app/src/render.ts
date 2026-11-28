// Pure screen-text builders for the glasses UI.
// One function per state; every screen fits the single-screen budget
// (<= 240 chars of body text) and every list-bound line is <= 64 chars.
// The exact copy lives here and is mirrored in docs/glasses-ui-flow.md.

import type { SessionMachine } from '../../core/state-machine.ts';
import { capDisplay, DISPLAY_CHARS } from '../../core/drafts.ts';
import { toGlassesText } from '../../core/triage.ts';

export interface Screen {
  /** Lines for a list container (each <= 63 chars — the firmware limit), when the state is a list. */
  listItems?: string[];
  /** Body text for a text container (<= 240 chars). */
  text?: string;
  /** Footer hint line, <= 64 chars. */
  hint: string;
}

export function screenFor(machine: SessionMachine): Screen {
  const chat = machine.currentChat;
  switch (machine.state) {
    case 'digest': {
      const items = machine.ctx.queue.slice(machine.ctx.index).map((c) => c.digestLine);
      return {
        listItems: [...items, 'Channels - digests'],
        hint: 'Tap a chat to open it',
      };
    }
    case 'thread': {
      if (!chat) return { text: 'No chat selected.', hint: '' };
      return {
        text: capMultiline(chat.title, chat.latestText),
        hint: 'Tap: drafts - Hold: dictate - Swipe dn: skip',
      };
    }
    case 'draftPicker': {
      const drafts = machine.ctx.draftOptions;
      if (drafts) return draftPickerScreen(drafts.map((d) => d.displayText));
      return {
        listItems: ['(drafts loading...)', 'Dictate my own', 'Skip chat'],
        hint: 'Tap a draft to use it',
      };
    }
    case 'dictating':
      return { text: 'Listening...\nSpeak now, tap when done.', hint: 'Tap: use this - your words, your send' };
    case 'confirmSend': {
      const draft = machine.ctx.currentDraft;
      return {
        listItems: [`Send: ${capDisplay(draft?.text ?? '', 52)}`, 'Back to drafts'],
        hint: 'Nothing sends without this tap',
      };
    }
    case 'sending':
      return { text: 'Sending...', hint: '' };
    case 'sent':
      return {
        text: machine.queueDone ? 'All caught up.' : 'Sent.\nNext chat coming up.',
        hint: 'Tap: continue',
      };
    case 'channelList': {
      const briefs = machine.ctx.channelOptions;
      if (briefs) return channelListScreen(briefs.map((b) => b.title));
      return { listItems: ['(channels loading...)'], hint: 'Tap a channel for its brief' };
    }
    case 'channelBrief': {
      const brief = machine.ctx.currentBrief;
      if (!brief) return { text: 'No brief.', hint: '' };
      const saved = machine.ctx.savedPostIds.includes(`${brief.channelId}:0`);
      return {
        text: capMultiline(brief.title, brief.lines.join('\n')),
        hint: saved ? 'Saved to Saved Messages' : 'Tap: save top post - Swipe up: back',
      };
    }
    case 'inboxZero':
      return { text: 'Inbox zero.\nNothing needs you right now.', hint: 'Double-tap: exit' };
    case 'error':
      return {
        text: capMultiline('Send failed.', machine.ctx.lastError ?? ''),
        hint: 'Tap: retry - Swipe up: back to drafts',
      };
    case 'idle':
      return { text: 'TeleBrief\nLoading your inbox...', hint: '' };
    case 'closed':
      return { text: '', hint: '' };
  }
}

/**
 * Cap body text to the single-screen budget WITHOUT collapsing newlines.
 * (capDisplay routes through toGlassesText, which folds every run of
 * whitespace — including the line break between a title and its body —
 * into one space. That is why the thread screen used to render
 * "AnnaCan we move..." as one run. Each line is capped on its own here
 * so a long first line cannot eat the lines after it.)
 */
export function capMultiline(title: string, body: string, max = DISPLAY_CHARS): string {
  const head = toGlassesText(title);
  const lineMax = Math.max(64, max - head.length - 1);
  const lines = body
    .split('\n')
    .map((line) => capDisplay(line, lineMax))
    .filter((line) => line.length > 0);
  const text = [head, ...lines].join('\n');
  return text.length <= max ? text : `${text.slice(0, max - 3).trimEnd()}...`;
}
export function draftPickerScreen(draftTexts: string[]): Screen {
  return {
    listItems: [...draftTexts.map((t) => capDisplay(t, 63)), 'Dictate my own', 'Skip chat'],
    hint: 'Tap a draft to use it',
  };
}

/** Channel list screen once briefs are loaded. */
export function channelListScreen(titles: string[]): Screen {
  // The last row is the way back: list swipes move the highlight
  // inside the firmware and never reach the app, so a swipe-up cannot
  // be the exit from this list.
  return { listItems: [...titles, 'Back to digest'], hint: 'Tap a channel for its brief' };
}
