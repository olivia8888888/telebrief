// Pipeline: the whole data flow in one place.
//
//   Telegram (account/bot) --fetch--> ChatThread[]
//     -> triageThreads()  -> ranked queue + digest lines   (deterministic)
//     -> SessionMachine   -> one chat at a time            (state machine)
//     -> LlmAdapter       -> 3 reply drafts                (AI, fallible)
//     -> user tap         -> TelegramAdapter.sendMessage   (one-tap send)
//   Channels --fetch--> ChannelPost[] -> LlmAdapter.summarize -> 3-line brief
//
// The glasses app holds none of this logic; it renders machine state and
// forwards gestures. The backend hosts this pipeline behind HTTP.

import type { ChannelBrief, ChannelPost, SessionPlan } from './types.ts';
import type { LlmAdapter, TelegramAdapter } from './adapters.ts';
import { planSession, triageThreads } from './triage.ts';
import { SessionMachine } from './state-machine.ts';

export interface TriageSession {
  plan: SessionPlan;
  machine: SessionMachine;
}

export async function startSession(
  telegram: TelegramAdapter,
  me: string,
  now: number,
): Promise<TriageSession> {
  const threads = await telegram.fetchThreads();
  const queue = triageThreads(threads, me, now);
  const plan = planSession(queue);
  const machine = new SessionMachine(queue);
  machine.dispatch(queue.length > 0 ? 'OPEN' : 'EMPTY');
  return { plan, machine };
}

export async function briefForChannel(
  telegram: TelegramAdapter,
  llm: LlmAdapter,
  channelId: string,
): Promise<ChannelBrief | null> {
  const posts = (await telegram.fetchChannelPosts()).filter((p: ChannelPost) => p.channelId === channelId);
  if (posts.length === 0) return null;
  return llm.summarizeChannel(posts[0].channelTitle, posts);
}

export async function listChannelBriefs(
  telegram: TelegramAdapter,
  llm: LlmAdapter,
): Promise<ChannelBrief[]> {
  const posts = await telegram.fetchChannelPosts();
  const byChannel = new Map<string, ChannelPost[]>();
  for (const post of posts) {
    const list = byChannel.get(post.channelId) ?? [];
    list.push(post);
    byChannel.set(post.channelId, list);
  }
  const briefs: ChannelBrief[] = [];
  for (const [, channelPosts] of byChannel) {
    briefs.push(await llm.summarizeChannel(channelPosts[0].channelTitle, channelPosts));
  }
  return briefs;
}
