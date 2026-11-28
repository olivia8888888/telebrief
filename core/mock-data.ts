// Seeded demo dataset: 3 chats + 2 channels.
// Used by the mock adapters, the tests, the session simulator, and the
// demo video fallback if live Telegram is unreachable. Times are derived
// from the `now` passed in, so the data never goes stale.

import type { ChannelPost, ChatThread } from './types.ts';

const MIN = 60000;

export function seedThreads(now: number): ChatThread[] {
  return [
    {
      chatId: 'chat-anna',
      title: 'Anna',
      kind: 'dm',
      unreadCount: 2,
      pinned: true,
      messages: [
        { id: 'a1', chatId: 'chat-anna', sender: 'Anna', text: 'Hi! The landlord sent the new dates for the flat viewing.', sentAt: now - 95 * MIN, outgoing: false },
        { id: 'a2', chatId: 'chat-anna', sender: 'me', text: 'Friday afternoon is fine on my side.', sentAt: now - 90 * MIN, outgoing: true },
        { id: 'a3', chatId: 'chat-anna', sender: 'Anna', text: 'Can we move the viewing to Friday 3pm? He can only do Friday.', sentAt: now - 12 * MIN, outgoing: false },
      ],
    },
    {
      chatId: 'chat-studio',
      title: 'Studio Ops',
      kind: 'group',
      unreadCount: 4,
      messages: [
        { id: 's1', chatId: 'chat-studio', sender: 'Marco', text: 'Deploy is blocked again, build failed on the last step.', sentAt: now - 50 * MIN, outgoing: false },
        { id: 's2', chatId: 'chat-studio', sender: 'Marco', text: 'Can you send the new price list today? The client is waiting on it.', sentAt: now - 25 * MIN, outgoing: false },
      ],
    },
    {
      chatId: 'chat-mum',
      title: 'Mum',
      kind: 'dm',
      unreadCount: 1,
      messages: [
        { id: 'm1', chatId: 'chat-mum', sender: 'Mum', text: 'Dinner at ours on Sunday? Your sister is coming too.', sentAt: now - 300 * MIN, outgoing: false },
      ],
    },
  ];
}

export function seedChannelPosts(now: number): ChannelPost[] {
  return [
    { channelId: 'ch-product', channelTitle: 'Product News', text: 'G2 developer portal opens beta uploads for all hackathon teams this week.', sentAt: now - 60 * MIN },
    { channelId: 'ch-product', channelTitle: 'Product News', text: 'Firmware 2.1 adds long-press events on the temple touchpad.', sentAt: now - 120 * MIN },
    { channelId: 'ch-product', channelTitle: 'Product News', text: 'Community call on Friday: what makes a glanceable app, with the design team.', sentAt: now - 180 * MIN },
    { channelId: 'ch-dubai', channelTitle: 'Dubai Events', text: 'Demo Day runs Dec 3 at Daos Hub, finalists can join remotely.', sentAt: now - 90 * MIN },
    { channelId: 'ch-dubai', channelTitle: 'Dubai Events', text: 'New coworking space opens in Internet City with day passes.', sentAt: now - 240 * MIN },
    { channelId: 'ch-dubai', channelTitle: 'Dubai Events', text: 'Weekend market at the marina, local makers and food stalls.', sentAt: now - 400 * MIN },
  ];
}
