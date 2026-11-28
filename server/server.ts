// TeleBrief backend — plain Node http server, zero dependencies.
//
//   TELEBRIEF_MODE=mock (default)  everything runs on seeded data.
//   TELEBRIEF_MODE=live            real adapters; each endpoint answers
//                                  501 until its adapter is wired (see
//                                  BLOCKERS.md). Secrets come from env
//                                  vars only, never from the repo.
//
// Endpoints (JSON):
//   GET  /health
//   GET  /digest                 ranked queue + session plan
//   GET  /thread/:chatId         full thread for the thread screen
//   POST /drafts  {chatId}       3 reply drafts (AI, or template fallback)
//   POST /send    {chatId, text} send via Telegram, returns receipt
//   POST /stt     (raw PCM body) speech-to-text -> {transcript}
//   GET  /channels               3-line briefs per channel
//   POST /channels/save {channelId, postIndex}

import { createServer } from 'node:http';
import { MockLlmAdapter, MockTelegramAdapter } from '../core/adapters.ts';
import { templateDrafts } from '../core/drafts.ts';
import { seedThreads } from '../core/mock-data.ts';
import { listChannelBriefs, startSession } from '../core/pipeline.ts';

const MODE = process.env.TELEBRIEF_MODE ?? 'mock';
const ME = process.env.TELEBRIEF_ME ?? 'me';
const PORT = Number(process.env.PORT ?? 8787);

const telegram = new MockTelegramAdapter(Date.now());
const llm = new MockLlmAdapter();

class NotWiredError extends Error {}
function liveOnly(what: string, envNeeded: string[]): never {
  throw new NotWiredError(`${what} is not wired yet. Needs env: ${envNeeded.join(', ')} (see BLOCKERS.md)`);
}

function json(res: import('node:http').ServerResponse, status: number, body: unknown): void {
  // The glasses app runs in a WebView served from the Vite dev server
  // (:5173) while this backend is on :8787 — a cross-origin fetch.
  // The Even Hub whitelist is a separate gate (app.json); the browser
  // still enforces CORS, so the backend must answer it. `*` is fine
  // for the local mock backend; a deployed backend should restrict
  // this to the app's own origin.
  res.writeHead(status, {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
  });
  res.end(JSON.stringify(body));
}

async function readBody(req: import('node:http').IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  try {
    if (req.method === 'OPTIONS') {
      return json(res, 204, {});
    }
    if (req.method === 'GET' && url.pathname === '/health') {
      return json(res, 200, { ok: true, mode: MODE });
    }
    if (req.method === 'GET' && url.pathname === '/digest') {
      if (MODE === 'live') liveOnly('account-mode thread fetch', ['TELEGRAM_API_ID', 'TELEGRAM_API_HASH', 'TELEGRAM_SESSION']);
      const { plan } = await startSession(telegram, ME, Date.now());
      return json(res, 200, plan);
    }
    if (req.method === 'GET' && url.pathname.startsWith('/thread/')) {
      const chatId = decodeURIComponent(url.pathname.slice('/thread/'.length));
      const thread = seedThreads(Date.now()).find((t) => t.chatId === chatId);
      if (!thread) return json(res, 404, { error: 'unknown chat' });
      return json(res, 200, thread);
    }
    if (req.method === 'POST' && url.pathname === '/drafts') {
      const { chatId } = JSON.parse((await readBody(req)).toString('utf8')) as { chatId: string };
      const thread = seedThreads(Date.now()).find((t) => t.chatId === chatId);
      if (!thread) return json(res, 404, { error: 'unknown chat' });
      if (MODE === 'live' && !process.env.LLM_API_KEY) {
        // Graceful degradation: no key -> template drafts, labelled as such.
        return json(res, 200, { drafts: templateDrafts(thread), degraded: 'template' });
      }
      return json(res, 200, { drafts: await llm.draftReplies(thread) });
    }
    if (req.method === 'POST' && url.pathname === '/send') {
      const { chatId, text } = JSON.parse((await readBody(req)).toString('utf8')) as { chatId: string; text: string };
      if (MODE === 'live') liveOnly('Telegram send', ['TELEGRAM_BOT_TOKEN or account session']);
      return json(res, 200, await telegram.sendMessage(chatId, text));
    }
    if (req.method === 'POST' && url.pathname === '/stt') {
      const pcm = await readBody(req);
      if (MODE === 'live') liveOnly('speech-to-text', ['STT_API_KEY', 'STT_ENDPOINT']);
      const { MockSttAdapter } = await import('../core/adapters.ts');
      return json(res, 200, { transcript: await new MockSttAdapter().transcribe(new Uint8Array(pcm)) });
    }
    if (req.method === 'GET' && url.pathname === '/channels') {
      return json(res, 200, { briefs: await listChannelBriefs(telegram, llm) });
    }
    if (req.method === 'POST' && url.pathname === '/channels/save') {
      const { channelId, postIndex } = JSON.parse((await readBody(req)).toString('utf8')) as { channelId: string; postIndex: number };
      const posts = (await telegram.fetchChannelPosts()).filter((p) => p.channelId === channelId);
      const post = posts[postIndex];
      if (!post) return json(res, 404, { error: 'unknown post' });
      await telegram.saveToSavedMessages(post);
      return json(res, 200, { saved: true });
    }
    return json(res, 404, { error: 'not found' });
  } catch (err) {
    if (err instanceof NotWiredError) return json(res, 501, { error: err.message });
    return json(res, 500, { error: (err as Error).message });
  }
});

server.listen(PORT, () => {
  console.log(`TeleBrief backend on http://localhost:${PORT} (mode=${MODE})`);
});
