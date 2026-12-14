// Where listings come from.
//
// Only sources that publish listings for programs to read, with no key:
//   - Greenhouse Job Board API   boards-api.greenhouse.io
//   - Lever Postings API         api.lever.co
//   - Ashby public posting API   api.ashbyhq.com
//   - Himalayas remote jobs API  himalayas.app (read live only, shown with a
//     link back to Himalayas, never copied into the bundled feed)
//
// This file has no Cloudflare-specific code, so scripts/capture-feed.mjs can
// run the same parsers in Node.

import { GREENHOUSE, LEVER, ASHBY } from './companies.js';
import { clean, safeUrl, snippetFrom, stripHtml, yearsAsked } from './text.js';

export const USER_AGENT = 'job-scout-workshop-agent/1.0 (personal job search agent; reads public job board APIs)';
export const LEVER_PAGE = 25; // postings per request, keeps each response small
export const MAX_BYTES = 1_300_000; // skip any response bigger than this (free plan CPU is tiny)
export const MAX_PER_SOURCE = 60; // listings kept per company

const mk = (ats, short) => ([slug, name]) => ({ key: `${short}:${slug}`, ats, slug, name });
const gh = GREENHOUSE.map(mk('greenhouse', 'gh'));
const lv = LEVER.map(mk('lever', 'lv'));
const ab = ASHBY.map(mk('ashby', 'ab'));

/** All sources, interleaved so that every run touches more than one hiring system. */
export const SOURCES = (() => {
  const out = [];
  for (let i = 0; i < Math.max(gh.length, lv.length, ab.length); i++) {
    if (gh[i]) out.push(gh[i]);
    if (lv[i]) out.push(lv[i]);
    if (ab[i]) out.push(ab[i]);
  }
  return out;
})();

export function sourceUrl(src, page = 0) {
  if (src.ats === 'greenhouse') return `https://boards-api.greenhouse.io/v1/boards/${src.slug}/jobs`;
  if (src.ats === 'lever') return `https://api.lever.co/v0/postings/${src.slug}?mode=json&limit=${LEVER_PAGE}&skip=${page * LEVER_PAGE}`;
  return `https://api.ashbyhq.com/posting-api/job-board/${src.slug}`;
}

// ---------- classification (plain code, no model) ----------

const INDIA = /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|navi mumbai|gurgaon|gurugram|noida|delhi|chennai|kolkata|ahmedabad|kochi|jaipur|indore|coimbatore|trivandrum|thiruvananthapuram|chandigarh|mohali|bhubaneswar|nagpur|vadodara|surat|lucknow|mysuru|mysore|visakhapatnam|goa)\b/i;
const INDIA_CODE = /(^|[\s,(|-])IND?($|[\s,)|-])/; // "Pune, IN" or "IN-Bangalore" or "Bangalore, IND"
const REMOTE = /\b(remote|work from home|wfh|anywhere)\b/i;
const REMOTE_OK_FOR_INDIA = /\b(india|apac|asia|worldwide|global|anywhere)\b/i;
const INTERN = /\b(intern|interns|internship|trainee|apprentice|apprenticeship|co-?op|working student|summer analyst|industrial training)\b/i;
const NEWGRAD = /\b(new grad|new graduate|graduate|university|campus|early career|early talent|entry[- ]level|fresher|freshers|junior|jr|associate|sde[- ]?1|sde[- ]?i|engineer[- ]?i|engineer 1|developer i|analyst i|level 1)\b/i;
const SENIOR = /\b(senior|sr|staff|principal|lead|manager|director|head|vp|vice president|architect|distinguished|fellow|chief|president|partner|expert|executive|ii|iii|iv|2|3|4|5|l[3-9]|[2-9]\+? ?(?:years|yrs))\b/i;

/** intern | newgrad | general | senior */
export function classify(title, employmentType = '') {
  const t = String(title || '');
  if (INTERN.test(t) || /\bintern/i.test(employmentType)) {
    // "Internship Program Manager" is a job for someone who runs internships, not an internship.
    return /\b(intern|internship|trainee|apprentice|apprenticeship) (program |programme )?(manager|lead|director|coordinator)\b/i.test(t) ? 'senior' : 'intern';
  }
  if (SENIOR.test(t)) return 'senior';
  if (NEWGRAD.test(t)) return 'newgrad';
  return 'general';
}

/** Is this place useful for a student in India? */
export function placeInfo(locText, remoteFlag = false) {
  const loc = String(locText || '');
  const india = INDIA.test(loc) || INDIA_CODE.test(loc);
  const saysRemote = remoteFlag || REMOTE.test(loc);
  const bare = loc.replace(REMOTE, '').replace(/[^a-z]/gi, '') === '';
  const remote = saysRemote && (india || bare || REMOTE_OK_FOR_INDIA.test(loc));
  return { india, remote: remote ? 1 : 0, keep: india || remote };
}

function make(src, id, title, loc, url, employmentType, remoteFlag, descriptionPlain, posted) {
  const kind = classify(title, employmentType);
  if (kind === 'senior') return null;
  const place = placeInfo(loc, remoteFlag);
  if (!place.keep) return null;
  const link = safeUrl(url);
  if (!link || !title) return null;
  return {
    id: `${src.key}:${clean(String(id), 80)}`,
    src: src.ats,
    company: src.name,
    title: clean(title, 140),
    loc: clean(loc, 120),
    url: link,
    kind,
    remote: place.remote,
    snip: descriptionPlain ? snippetFrom(descriptionPlain) : '',
    exp: kind === 'intern' ? 0 : yearsAsked(descriptionPlain),
    posted: Number.isFinite(posted) ? posted : 0,
    via: '',
  };
}

/** Turn one API response into our small listing shape. Returns { listings, total, hasMore }. */
export function parseSource(src, json) {
  const out = [];
  let total = 0;
  let hasMore = false;
  if (src.ats === 'greenhouse') {
    const jobs = Array.isArray(json && json.jobs) ? json.jobs : [];
    total = jobs.length;
    for (const j of jobs) {
      const loc = (j.location && j.location.name) || '';
      const l = make(src, j.id, j.title, loc, j.absolute_url, '', false, '', Date.parse(j.first_published || j.updated_at || ''));
      if (l) out.push(l);
    }
  } else if (src.ats === 'lever') {
    const jobs = Array.isArray(json) ? json : [];
    total = jobs.length;
    hasMore = jobs.length >= LEVER_PAGE;
    for (const j of jobs) {
      const c = j.categories || {};
      let loc = [...new Set([c.location, ...(Array.isArray(c.allLocations) ? c.allLocations : [])].filter(Boolean))].slice(0, 4).join(' | ');
      if (j.country === 'IN' && !/india/i.test(loc)) loc += ' | India';
      const l = make(src, j.id, j.text, loc, j.hostedUrl, c.commitment || '', j.workplaceType === 'remote', j.descriptionPlain || '', Number(j.createdAt));
      if (l) out.push(l);
    }
  } else if (src.ats === 'ashby') {
    const jobs = Array.isArray(json && json.jobs) ? json.jobs : [];
    total = jobs.length;
    for (const j of jobs) {
      if (j.isListed === false) continue;
      const country = j.address && j.address.postalAddress && j.address.postalAddress.addressCountry;
      let loc = [...new Set([j.location, ...(Array.isArray(j.secondaryLocations) ? j.secondaryLocations.map((s) => s && s.location) : [])].filter(Boolean))].slice(0, 4).join(' | ');
      if (country && !loc.toLowerCase().includes(String(country).toLowerCase())) loc += ` | ${country}`;
      const l = make(src, j.id, j.title, loc, j.jobUrl, j.employmentType || '', j.isRemote === true, j.descriptionPlain || '', Date.parse(j.publishedAt || ''));
      if (l) out.push(l);
    }
  }
  // Keep the most student-friendly ones if a company has a lot of roles.
  const rank = { intern: 0, newgrad: 1, general: 2 };
  out.sort((a, b) => rank[a.kind] - rank[b.kind] || b.posted - a.posted);
  return { listings: out.slice(0, MAX_PER_SOURCE), total, hasMore };
}

/** Fetch one unit (one company, or one page of a Lever company). Never throws. */
export async function fetchSource(src, page = 0, fetchImpl = fetch) {
  const url = sourceUrl(src, page);
  try {
    const res = await fetchImpl(url, { headers: { 'user-agent': USER_AGENT, accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
    if (!res.ok) {
      if (res.body) await res.body.cancel();
      return { ok: false, error: `HTTP ${res.status}`, listings: [], total: 0, hasMore: false };
    }
    const declared = Number(res.headers.get('content-length') || 0);
    if (declared > MAX_BYTES) {
      if (res.body) await res.body.cancel();
      return { ok: false, error: 'response too large, skipped', listings: [], total: 0, hasMore: false };
    }
    const text = await res.text();
    if (text.length > MAX_BYTES) return { ok: false, error: 'response too large, skipped', listings: [], total: 0, hasMore: false };
    return { ok: true, ...parseSource(src, JSON.parse(text)) };
  } catch (e) {
    return { ok: false, error: clean(String((e && e.message) || e), 120), listings: [], total: 0, hasMore: false };
  }
}

// ---------- Greenhouse detail (the list endpoint has no description) ----------

export function greenhouseDetailUrl(listing) {
  const m = /^gh:([a-z0-9]+):(\d+)$/i.exec(listing.id);
  return m ? `https://boards-api.greenhouse.io/v1/boards/${m[1]}/jobs/${m[2]}` : '';
}

/** Returns { snip, exp } for one Greenhouse listing, or null when it cannot be read. */
export async function fetchGreenhouseDetail(listing, fetchImpl = fetch) {
  const url = greenhouseDetailUrl(listing);
  if (!url) return null;
  try {
    const res = await fetchImpl(url, { headers: { 'user-agent': USER_AGENT, accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) {
      if (res.body) await res.body.cancel();
      return null;
    }
    const text = await res.text();
    if (text.length > 200_000) return null;
    const plain = stripHtml(JSON.parse(text).content || '');
    return { snip: snippetFrom(plain), exp: listing.kind === 'intern' ? 0 : yearsAsked(plain) };
  } catch {
    return null;
  }
}

// ---------- Himalayas (remote roles) ----------
// Terms (himalayas.app/terms, clause 30A and the API page): use the public API
// within its limits, use applicationLink unchanged for Apply, show a visible
// link to Himalayas as the source, do not republish in bulk.

export function himalayasUrl(kind, query) {
  const p = new URLSearchParams({ country: 'IN', sort: 'recent' });
  if (kind === 'intern') p.set('employment_type', 'Intern');
  else p.set('seniority', 'Entry-level');
  const q = clean(query || '', 60);
  if (q) p.set('q', q);
  return `https://himalayas.app/jobs/api/search?${p}`;
}

export function parseHimalayas(json) {
  const jobs = Array.isArray(json && json.jobs) ? json.jobs : [];
  const out = [];
  for (const j of jobs) {
    const where = Array.isArray(j.locationRestrictions) ? j.locationRestrictions : [];
    if (where.length && !where.includes('India')) continue;
    const seniority = Array.isArray(j.seniority) ? j.seniority.join(' ') : '';
    if (/senior|manager|director|executive/i.test(seniority) && !/entry/i.test(seniority)) continue;
    const kindGuess = /intern/i.test(j.employmentType || '') ? 'intern' : classify(j.title, '');
    if (kindGuess === 'senior') continue;
    const kind = kindGuess === 'general' && /entry/i.test(seniority) ? 'newgrad' : kindGuess;
    const apply = safeUrl(j.applicationLink);
    const guid = safeUrl(j.guid);
    if (!apply || !j.title || !guid) continue;
    const slug = guid.replace(/^https:\/\/himalayas\.app\/companies\//, '').replace(/[^a-z0-9/_-]/gi, '').slice(0, 110);
    out.push({
      id: `hm:${slug}`,
      src: 'himalayas',
      company: clean(j.companyName, 80),
      title: clean(j.title, 140),
      loc: where.length ? 'Remote | India' : 'Remote | Worldwide',
      url: apply, // unchanged, as the Himalayas terms ask
      kind,
      remote: 1,
      snip: snippetFrom(stripHtml(j.description || j.excerpt || '')),
      exp: 0,
      posted: Number(j.pubDate) > 0 ? Number(j.pubDate) * 1000 : 0,
      via: guid, // shown as "via Himalayas"
    });
  }
  return out.slice(0, 20);
}

export async function fetchHimalayas(kind, query, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(himalayasUrl(kind, query), { headers: { 'user-agent': USER_AGENT, accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
    if (!res.ok) {
      if (res.body) await res.body.cancel();
      return { ok: false, error: `HTTP ${res.status}`, listings: [] };
    }
    const text = await res.text();
    if (text.length > MAX_BYTES) return { ok: false, error: 'response too large, skipped', listings: [] };
    return { ok: true, listings: parseHimalayas(JSON.parse(text)) };
  } catch (e) {
    return { ok: false, error: clean(String((e && e.message) || e), 120), listings: [] };
  }
}
