// Rebuilds src/fallback-feed.json and scripts/source-check.json.
// Run with:  node scripts/capture-feed.mjs
//
// It calls every job board in src/companies.js once (Lever in pages), counts
// what came back, and saves a small snapshot of real listings so the agent
// has something to show even if a job board is down during the workshop.
// Himalayas listings are never saved here (their terms forbid bulk copies).

import fs from 'node:fs';
import { SOURCES, fetchSource, fetchGreenhouseDetail } from '../src/sources.js';

const PER_COMPANY = 8;
const MAX_FEED = 340;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stats = [];
const picked = [];

async function one(src) {
  let page = 0;
  let all = [];
  let total = 0;
  let ok = true;
  let error = '';
  for (;;) {
    let r = await fetchSource(src, page);
    if (!r.ok) { await sleep(1500); r = await fetchSource(src, page); } // one retry
    if (!r.ok) { ok = page > 0; error = r.error; break; }
    total += r.total;
    all = all.concat(r.listings);
    if (!r.hasMore || page >= 14) break;
    page++;
    await sleep(250);
  }
  const count = (k) => all.filter((l) => l.kind === k).length;
  stats.push({ source: src.key, company: src.name, system: src.ats, ok, error, open_roles: total, kept_india_or_remote_not_senior: all.length, intern: count('intern'), entry_level: count('newgrad'), other: count('general') });
  const rank = { intern: 0, newgrad: 1, general: 2 };
  all.sort((a, b) => rank[a.kind] - rank[b.kind] || b.posted - a.posted);
  for (const l of all.slice(0, PER_COMPANY)) picked.push(l);
}

const queue = SOURCES.slice();
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) { await one(queue.shift()); await sleep(200); }
}));

// Best first across companies, then cap.
const rank = { intern: 0, newgrad: 1, general: 2 };
picked.sort((a, b) => rank[a.kind] - rank[b.kind] || b.posted - a.posted);
const feed = picked.slice(0, MAX_FEED);

// Greenhouse's list has no description, so fetch a short one for the saved listings.
const need = feed.filter((l) => l.src === 'greenhouse' && !l.snip);
let done = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (need.length) {
    const l = need.shift();
    const d = await fetchGreenhouseDetail(l);
    if (d) { l.snip = d.snip; l.exp = d.exp; }
    done++;
    await sleep(120);
  }
}));

const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // the date in India, as YYYY-MM-DD
stats.sort((a, b) => a.source.localeCompare(b.source));
fs.writeFileSync(new URL('../src/fallback-feed.json', import.meta.url), JSON.stringify({ captured: today, note: 'Real listings read from public Greenhouse, Lever and Ashby job-board APIs on the captured date. Used only until live data arrives.', listings: feed }) + '\n');
fs.writeFileSync(new URL('./source-check.json', import.meta.url), JSON.stringify({ checked: today, sources: stats }, null, 1) + '\n');

const okN = stats.filter((s) => s.ok && s.open_roles > 0).length;
const sum = (k) => stats.reduce((n, s) => n + s[k], 0);
console.log(`sources ok: ${okN}/${stats.length}`);
console.log(`open roles seen: ${sum('open_roles')}; kept (India or remote, not senior): ${sum('kept_india_or_remote_not_senior')}; intern ${sum('intern')}, entry-level ${sum('entry_level')}, other ${sum('other')}`);
console.log(`feed: ${feed.length} listings, ${feed.filter((l) => l.snip).length} with a description, greenhouse details fetched: ${done}`);
for (const s of stats.filter((s) => !s.ok)) console.log('FAILED', s.source, s.error);
