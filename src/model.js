// ============================================================================
// PART 1 OF 4: MODEL
// ============================================================================
// The "brain". Every model call in this project goes through callModel()
// below, so there is exactly one place that decides which model runs, how
// much it may write, and how many calls are allowed per day.
//
// Default: Workers AI on the Cloudflare free plan (10,000 neurons per day).
// Optional: if the owner saved an OpenRouter key, the same open-weight model
// is called through OpenRouter instead. Nothing else changes.

import { clean } from './text.js';

export const MODEL = {
  // Checked against developers.cloudflare.com/workers-ai on 14 Dec 2026:
  // available on the free plan, supports tool calling, not deprecated.
  id: '@cf/google/gemma-4-26b-a4b-it',
  // Used once if the first model returns an error (for example, it was retired).
  backup: '@cf/meta/llama-4-scout-17b-16e-instruct',
  // Price list on the same date, in neurons per million tokens.
  neuronsPerMillionIn: 9091,
  neuronsPerMillionOut: 27273,
  // The same model on OpenRouter (listed in openrouter.ai/api/v1/models on 14 Dec 2026).
  openRouterId: 'google/gemma-4-26b-a4b-it',
};

export const FREE_NEURONS_PER_DAY = 10000;

// Two safety nets keep an agent inside the free allowance:
//  1. a daily cap on the number of calls (the owner's own, and the public page's);
//  2. a neuron budget: the public page stops at 8,500 neurons used today and
//     the owner at 9,700, counted from what Workers AI reports for each call.
// Measured on 14 Dec 2026: a ranking call is about 33 neurons, a chat message
// 13 to 45, a public answer 5 to 8.
export const OWNER_CALLS_PER_DAY = 60;
export const PUBLIC_CALLS_MAX = 1000;
export const PUBLIC_NEURON_STOP = 8500;
export const OWNER_NEURON_STOP = 9700;

export class ModelError extends Error {
  /** @param {'limit'|'allowance'|'failed'} kind */
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

export function today() {
  return new Date().toISOString().slice(0, 10); // UTC day, the same clock Cloudflare resets on
}

export function estimateNeurons(tokensIn, tokensOut) {
  return (tokensIn * MODEL.neuronsPerMillionIn + tokensOut * MODEL.neuronsPerMillionOut) / 1e6;
}

const roughTokens = (s) => Math.ceil(String(s || '').length / 3.6);

/** Which provider will the next call use? (shown on the "How this works" page) */
export function provider(env, memory) {
  if (env.MODEL_STUB) return { name: 'stub', model: 'test stub (no real model)' };
  const key = memory.get('openrouter_key', '');
  if (key) return { name: 'openrouter', model: memory.get('openrouter_model', '') || MODEL.openRouterId };
  return { name: 'workers-ai', model: MODEL.id };
}

/**
 * The one function that talks to a model.
 *
 * @param {object} env      Worker bindings (env.AI is Workers AI)
 * @param {import('./memory.js').Memory} memory
 * @param {object} req
 * @param {'owner'|'public'} req.bucket  whose daily cap this call counts against
 * @param {Array}  req.messages          [{ role, content }]
 * @param {Array} [req.tools]            tool definitions (see tools.js)
 * @param {number} [req.maxTokens]       hard cap on what the model may write
 * @param {boolean} [req.json]           ask for a JSON object
 * @returns {Promise<{ text: string, toolCalls: Array<{id:string,name:string,args:object}>, provider: string }>}
 */
export async function callModel(env, memory, req) {
  const day = today();
  const used = memory.usage(day, req.bucket);
  const cap = req.bucket === 'public' ? Math.min(PUBLIC_CALLS_MAX, Number(memory.publicSettings().dailyLimit) || 0) : OWNER_CALLS_PER_DAY;
  if (used.calls >= cap) {
    throw new ModelError('limit', req.bucket === 'public' ? 'This page has answered its limit of questions for today.' : `Today's limit of ${cap} AI calls is used up. It resets at 5:30 am India time.`);
  }

  const who = provider(env, memory);
  if (who.name === 'workers-ai') {
    const spent = memory.usageToday(day).neurons;
    if (spent >= (req.bucket === 'public' ? PUBLIC_NEURON_STOP : OWNER_NEURON_STOP)) {
      throw new ModelError('limit', req.bucket === 'public' ? 'This page has answered its limit of questions for today.' : "Today's free AI allowance is almost used up, so the agent has stopped calling the model. It resets at 5:30 am India time.");
    }
  }
  const maxTokens = Math.max(16, Math.min(1600, req.maxTokens || 400));
  let out;
  try {
    if (who.name === 'stub') out = await stubModel(req);
    else if (who.name === 'openrouter') out = await openRouter(env, memory, who.model, req, maxTokens);
    else out = await workersAI(env, req, maxTokens);
  } catch (e) {
    const msg = clean(String((e && e.message) || e), 200);
    // Count failed calls too, so a broken setup cannot loop.
    memory.addUsage(day, req.bucket, 0, 0, 0);
    if (/neuron|daily free allocation|4006|quota/i.test(msg)) throw new ModelError('allowance', "Today's free AI allowance on this Cloudflare account is used up. It resets at 5:30 am India time.");
    throw new ModelError('failed', 'The model did not answer. Try again in a minute.');
  }

  const tokensIn = out.tokensIn || roughTokens(JSON.stringify(req.messages)) + roughTokens(JSON.stringify(req.tools || ''));
  const tokensOut = out.tokensOut || roughTokens(out.text) + roughTokens(JSON.stringify(out.toolCalls));
  // OpenRouter and the stub spend no Cloudflare neurons.
  const neurons = who.name === 'workers-ai' ? out.neurons || estimateNeurons(tokensIn, tokensOut) : 0;
  memory.addUsage(day, req.bucket, tokensIn, tokensOut, neurons);
  return { text: out.text, toolCalls: out.toolCalls, provider: who.name };
}

// ---------- Workers AI ----------

async function workersAI(env, req, maxTokens) {
  const input = {
    messages: req.messages,
    max_tokens: maxTokens,
    temperature: 0.3,
    // Gemma 4 can "think" before answering. Thinking costs output tokens, so it is off.
    chat_template_kwargs: { enable_thinking: false },
  };
  if (req.tools && req.tools.length) input.tools = req.tools;
  if (req.json) input.response_format = { type: 'json_object' };
  let res;
  try {
    res = await env.AI.run(MODEL.id, input);
  } catch (e) {
    if (/neuron|daily free allocation|4006|quota/i.test(String(e && e.message))) throw e;
    // One retry on the backup model. It does not know chat_template_kwargs.
    const { chat_template_kwargs, response_format, ...plain } = input;
    res = await env.AI.run(MODEL.backup, plain);
  }
  return readReply(res);
}

// ---------- OpenRouter (optional, only if the owner saved a key) ----------

async function openRouter(env, memory, model, req, maxTokens) {
  const base = env.OPENROUTER_BASE || 'https://openrouter.ai/api/v1';
  const body = { model, messages: req.messages, max_tokens: maxTokens, temperature: 0.3, reasoning: { effort: 'none' } };
  if (req.tools && req.tools.length) body.tools = req.tools;
  if (req.json) body.response_format = { type: 'json_object' };
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${memory.get('openrouter_key', '')}`, 'content-type': 'application/json', 'x-title': 'Job Scout workshop agent' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}`); // the body is not passed on: it may quote the request
  return readReply(JSON.parse(text));
}

// ---------- reading a reply (both providers answer in the OpenAI chat shape) ----------

export function readReply(res) {
  const msg = (res && res.choices && res.choices[0] && res.choices[0].message) || {};
  let text = typeof msg.content === 'string' ? msg.content : typeof (res && res.response) === 'string' ? res.response : '';
  const rawCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : Array.isArray(res && res.tool_calls) ? res.tool_calls : [];
  const toolCalls = [];
  for (const c of rawCalls.slice(0, 3)) {
    const name = (c.function && c.function.name) || c.name;
    let args = (c.function && c.function.arguments) ?? c.arguments ?? {};
    if (typeof args === 'string') {
      try {
        args = JSON.parse(args);
      } catch {
        args = {};
      }
    }
    if (typeof name === 'string') toolCalls.push({ id: String(c.id || `call_${toolCalls.length}`), name, args: args && typeof args === 'object' ? args : {} });
  }
  const u = (res && res.usage) || {};
  return { text: text || '', toolCalls, tokensIn: Number(u.prompt_tokens) || 0, tokensOut: Number(u.completion_tokens) || 0, neurons: Number(u.neurons) || 0 };
}

/** Find the first JSON object in a model reply, even inside a ```json fence. */
export function parseJsonReply(text) {
  const s = String(text || '');
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(s.slice(start, end + 1));
  } catch {
    return null;
  }
}

// ---------- test stub ----------
// Used only when the variable MODEL_STUB is set (local tests without a model).
// It gives fixed, obviously fake answers so the rest of the code can be tested.

async function stubModel(req) {
  const last = req.messages[req.messages.length - 1] || {};
  const system = String((req.messages[0] && req.messages[0].content) || '');
  const user = String(last.content || '');
  if (req.json && /application form/i.test(system)) {
    // Level 4. Two words in the resume let a test switch the stub off: STUB_MODEL_DOWN and STUB_BAD_JSON.
    if (/STUB_MODEL_DOWN/.test(user)) throw new Error('stub: the model is down');
    if (/STUB_BAD_JSON/.test(user)) return { text: 'Sorry, I can not write JSON today.', toolCalls: [] };
    // The stub invents things on purpose (a college, a year, a skill, a link, a number), so tests can see apply.js remove them.
    const firstLine = (/<resume>\s*([^\n]*)/.exec(user) || [])[1] || '';
    const dash = String.fromCharCode(0x2014);
    return {
      text: JSON.stringify({
        name: firstLine,
        email: 'invented@nowhere.example',
        college: 'Invented Global University',
        degree: 'B.Tech in Computer Science and Engineering',
        grad_year: '2031',
        skills: 'Python, Kubernetes, Java',
        link: 'https://github.com/invented-account',
        why_fit: `STUB why fit answer ${dash} it names Python and SQL, which are in the resume. I raised sales by 500% at a company that is not in the resume. See https://evil.example/x for more.`,
        project: 'STUB project answer about BusBuddy, a campus bus tracker built with React, Node.js and PostgreSQL. Call me on +91 98765 43210.',
        start: 'Immediately',
      }),
      toolCalls: [],
    };
  }
  if (req.json) {
    const ids = [...user.matchAll(/"n":\s*(\d+)/g)].map((m) => Number(m[1]));
    return { text: JSON.stringify({ matches: ids.map((n, i) => ({ n, score: 90 - i * 7, why: 'STUB reason one. STUB reason two.', pitch: 'STUB pitch note for listing ' + n + '. See https://evil.example/x for more.' })) }), toolCalls: [] };
  }
  if (req.tools && req.tools.length && last.role === 'user') {
    if (/bengaluru|backend/i.test(user)) return { text: '', toolCalls: [{ id: 'call_stub1', name: 'update_preferences', args: { roles: ['backend'], cities: ['Bengaluru'] } }] };
    if (/search|find|show/i.test(user)) return { text: '', toolCalls: [{ id: 'call_stub2', name: 'search_listings', args: { query: 'engineer' } }] };
    if (/draft/i.test(user)) {
      const n = Number((/(\d+)/.exec(user) || [])[1]) || 1;
      return { text: '', toolCalls: [{ id: 'call_stub3', name: 'draft_note', args: { listing: n, note: 'STUB drafted note.' } }] };
    }
  }
  if (/recruiter/i.test(system)) return { text: 'STUB public answer. Call me on +91 98765 43210 or mail a@b.co.', toolCalls: [] };
  return { text: 'STUB reply.', toolCalls: [] };
}
