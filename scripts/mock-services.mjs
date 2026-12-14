// A tiny stand-in for Telegram and OpenRouter, for local tests only.
// Run:  node scripts/mock-services.mjs   (listens on http://localhost:8790)
// Then start the agent with TELEGRAM_API_BASE and OPENROUTER_BASE pointing at it
// (see the README, "Testing without real services").
// Every call it receives is kept in memory and can be read at GET /calls.

import http from 'node:http';

const calls = [];
const read = (req) => new Promise((resolve) => { let s = ''; req.on('data', (d) => (s += d)); req.on('end', () => resolve(s)); });

http.createServer(async (req, res) => {
  const body = await read(req);
  const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (req.url === '/calls') return send(200, calls);
  if (req.url === '/reset') { calls.length = 0; return send(200, { ok: true }); }

  // Telegram Bot API:  /bot<token>/<method>
  const tg = /^\/bot([^/]+)\/(\w+)$/.exec(req.url);
  if (tg) {
    const [, token, method] = tg;
    let payload = {}; try { payload = JSON.parse(body || '{}'); } catch {}
    calls.push({ service: 'telegram', method, token_ok: token.startsWith('123456789:'), payload });
    if (!token.startsWith('123456789:')) return send(401, { ok: false, error_code: 401, description: 'Unauthorized' });
    if (method === 'getMe') return send(200, { ok: true, result: { id: 123456789, is_bot: true, first_name: 'Mock Scout', username: 'mock_scout_bot' } });
    if (method === 'sendMessage') return send(200, { ok: true, result: { message_id: calls.length, chat: { id: payload.chat_id }, text: payload.text } });
    return send(200, { ok: true, result: true });
  }

  // OpenRouter:  /or/chat/completions  (OpenAI chat shape)
  if (req.url === '/or/chat/completions') {
    let payload = {}; try { payload = JSON.parse(body || '{}'); } catch {}
    const auth = req.headers.authorization || '';
    calls.push({ service: 'openrouter', auth_shape: auth.replace(/(Bearer .{6}).*/, '$1...'), model: payload.model, has_tools: Array.isArray(payload.tools), json: !!payload.response_format, reasoning: payload.reasoning, messages: (payload.messages || []).length });
    if (!/^Bearer sk-or-/.test(auth)) return send(401, { error: { message: 'No auth credentials found', code: 401 } });
    const user = String((payload.messages || []).at(-1)?.content || '');
    let content = 'MOCK OPENROUTER reply.';
    if (payload.response_format) {
      const ids = [...user.matchAll(/"n":\s*(\d+)/g)].map((m) => Number(m[1]));
      content = JSON.stringify({ matches: ids.map((n, i) => ({ n, score: 80 - i * 5, why: 'MOCK OPENROUTER reason. It fits.', pitch: 'MOCK OPENROUTER pitch note for listing ' + n + ', long enough to be accepted by the checks.' })) });
    }
    return send(200, { id: 'gen-mock', model: payload.model, choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }], usage: { prompt_tokens: 100, completion_tokens: 40, total_tokens: 140 } });
  }
  send(404, { ok: false, description: 'mock: not found' });
}).listen(8790, () => console.log('mock services on http://localhost:8790'));
