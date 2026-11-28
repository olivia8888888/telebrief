// Decoding of Even Hub event envelopes into TeleBrief gestures.
//
// Platform fact (official templates README, github.com/even-realities/
// evenhub-templates): CLICK_EVENT is 0 and protobuf omits zero-value
// fields, so a single tap arrives with NO eventType at all. The default
// must be resolved inside each envelope check — never as
// `event.sysEvent?.eventType ?? CLICK_EVENT`, which would fire the tap
// handler on scrolls, lifecycle events, and audio frames.
// Taps/double-taps/lifecycle arrive on sysEvent, scrolls on textEvent,
// PCM audio on audioEvent. Explicit ids are matched before the CLICK
// fallback.
//
// Long-press (SDK 0.0.14+, LONG_PRESS_EVENT = 9) arrives on sysEvent as
// a pair: LONG_PRESS_EVENT on press, LONG_PRESS_RELEASE_EVENT (10) on
// release. The release is ignored — dictation starts on the press and
// stops on the tap in the dictating screen.
//
// List containers report through listEvent (List_ItemEvent): the host
// sends the current selection as currentSelectItemIndex, so a tap on a
// list item is decoded with its index. A listEvent takes priority over
// a sysEvent for the same physical gesture.

import { OsEventTypeList } from '@evenrealities/even_hub_sdk';

export type Gesture =
  | { kind: 'tap' }
  | { kind: 'doubleTap' }
  | { kind: 'scrollTop' }
  | { kind: 'scrollBottom' }
  | { kind: 'longPress' }
  | { kind: 'listTap'; index: number }
  | { kind: 'listScrollTop'; index: number }
  | { kind: 'listScrollBottom'; index: number }
  | { kind: 'exit' }
  | { kind: 'audio'; pcm: Uint8Array }
  | { kind: 'none' };

interface Envelope {
  eventType?: OsEventTypeList;
}

interface ListEnvelope extends Envelope {
  currentSelectItemIndex?: number;
  currentSelectItemName?: string;
  containerID?: number;
}

interface HubEvent {
  sysEvent?: Envelope;
  textEvent?: Envelope;
  listEvent?: ListEnvelope;
  audioEvent?: { audioPcm?: Uint8Array };
}

function typeOf(envelope?: Envelope): OsEventTypeList | null {
  if (!envelope) return null;
  return envelope.eventType ?? OsEventTypeList.CLICK_EVENT;
}

function listIndex(envelope?: ListEnvelope): number {
  const i = envelope?.currentSelectItemIndex;
  return typeof i === 'number' && Number.isFinite(i) ? i : 0;
}

export function decodeGesture(event: HubEvent): Gesture {
  const pcm = event.audioEvent?.audioPcm;
  if (pcm && pcm.length > 0) return { kind: 'audio', pcm };

  // A list container reports the gesture itself, with the selection.
  if (event.listEvent) {
    const listType = typeOf(event.listEvent);
    if (listType === OsEventTypeList.DOUBLE_CLICK_EVENT) return { kind: 'doubleTap' };
    if (listType === OsEventTypeList.SCROLL_TOP_EVENT) return { kind: 'listScrollTop', index: listIndex(event.listEvent) };
    if (listType === OsEventTypeList.SCROLL_BOTTOM_EVENT) return { kind: 'listScrollBottom', index: listIndex(event.listEvent) };
    if (listType === OsEventTypeList.LONG_PRESS_EVENT) return { kind: 'longPress' };
    if (listType === OsEventTypeList.CLICK_EVENT) return { kind: 'listTap', index: listIndex(event.listEvent) };
    return { kind: 'none' };
  }

  const sysType = typeOf(event.sysEvent);
  const textType = typeOf(event.textEvent);
  const all = [sysType, textType];

  if (all.includes(OsEventTypeList.DOUBLE_CLICK_EVENT)) return { kind: 'doubleTap' };
  if (sysType === OsEventTypeList.SYSTEM_EXIT_EVENT || sysType === OsEventTypeList.ABNORMAL_EXIT_EVENT) {
    return { kind: 'exit' };
  }
  if (sysType === OsEventTypeList.LONG_PRESS_EVENT || textType === OsEventTypeList.LONG_PRESS_EVENT) {
    return { kind: 'longPress' };
  }
  if (all.includes(OsEventTypeList.SCROLL_TOP_EVENT)) return { kind: 'scrollTop' };
  if (all.includes(OsEventTypeList.SCROLL_BOTTOM_EVENT)) return { kind: 'scrollBottom' };
  if (all.includes(OsEventTypeList.CLICK_EVENT)) return { kind: 'tap' };
  return { kind: 'none' };
}
