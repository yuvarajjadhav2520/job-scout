// Telegram: the student's own bot sends them their matches.
// The bot token is a secret. It is stored in memory.js, used only here, and
// never sent to the browser or written to a log.

import { clean } from './text.js';

export const TOKEN_SHAPE = /^\d{6,12}:[A-Za-z0-9_-]{30,60}$/;

/** Call one Telegram Bot API method. Never throws, never includes the token in what it returns. */
export async function telegram(env, token, method, payload) {
  const base = env.TELEGRAM_API_BASE || 'https://api.telegram.org';
  try {
    const res = await fetch(`${base}/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload || {}),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json().catch(() => null);
    if (data && data.ok) return { ok: true, result: data.result };
    return { ok: false, error: clean((data && data.description) || `Telegram answered ${res.status}`, 160) };
  } catch {
    return { ok: false, error: 'Telegram could not be reached.' };
  }
}

export function maskToken(token) {
  return token ? `${token.split(':')[0].slice(0, 3)}...${token.slice(-4)}` : '';
}

/** Plain text only (no HTML or Markdown mode), so listing text cannot break or forge formatting. */
export function matchMessage(item, rank, baseUrl) {
  const lines = [
    `${rank}. ${item.title}`,
    `${item.company} | ${item.loc}`,
    '',
    clean(item.why, 300),
    '',
    item.src === 'himalayas' ? `Listing on Himalayas (apply from there): ${item.url}` : `Apply (official page): ${item.url}`,
  ];
  if (baseUrl) lines.push(`Your note: ${baseUrl}/draft/${item.n}`, `Fill the practice application: ${baseUrl}/apply/${item.n}`);
  return lines.join('\n').slice(0, 3500);
}
