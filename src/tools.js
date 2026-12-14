// ============================================================================
// PART 2 OF 4: TOOLS
// ============================================================================
// Things the agent can DO, beyond writing text. The model never runs code
// itself. It asks for a tool by name ("search_listings") with some arguments,
// this file checks the arguments and does the work, and the result goes back
// to the model.
//
// The agent has no tool that sends email and no tool that submits a job
// application. That is on purpose: the student does those.

import { rankFromMemory, fingerprint } from './scout.js';
import { clean, stripLinks } from './text.js';

/** What the model is told about each tool (OpenAI-style function definitions). */
export const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'search_listings',
      description: 'Search the job listings this agent has saved. Use it when the student asks to see roles of some kind or in some place.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Words to look for in the job title or description, for example "backend" or "data analyst". Leave empty for any.' },
          city: { type: 'string', description: 'A city, or "remote". Leave empty for any place.' },
          type: { type: 'string', enum: ['internship', 'fulltime', 'any'], description: 'Internship, full-time, or any.' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_preferences',
      description: "Change what the student wants from now on. Use it when the student says things like 'only show me backend roles in Bengaluru'. Only pass the fields that change.",
      parameters: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['internship', 'fulltime', 'both'] },
          roles: { type: 'array', items: { type: 'string' }, description: 'Role names, for example ["backend", "data analyst"].' },
          cities: { type: 'array', items: { type: 'string' } },
          remote: { type: 'boolean', description: 'Are remote roles welcome?' },
          skills: { type: 'array', items: { type: 'string' }, description: 'Skills to favour.' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'draft_note',
      description: 'Save a short pitch note for one listing so the student can copy it or open it in their mail app. It does not send anything.',
      parameters: {
        type: 'object',
        properties: {
          listing: { type: 'integer', description: 'The listing number.' },
          note: { type: 'string', description: 'The note, 45 to 90 words, first person, only facts from the resume, no links.' },
        },
        required: ['listing', 'note'],
      },
    },
  },
];

const card = (l) => ({ n: l.n, title: l.title, company: l.company, loc: l.loc, kind: l.kind, url: l.url, via: l.via, src: l.src, origin: l.origin });
const brief = (l) => ({ n: l.n, title: l.title, company: l.company, location: l.loc, type: l.kind === 'intern' ? 'internship' : l.kind === 'newgrad' ? 'entry level' : 'general' });
const list = (v, max, each) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []).map((x) => clean(x, each)).filter(Boolean).slice(0, max);

/** Clean up preferences, wherever they came from (the form or the model). */
export function tidyPrefs(input, base) {
  const p = { ...base };
  const t = input.type || input.kind;
  if (['internship', 'fulltime', 'both'].includes(t)) p.kind = t;
  if (input.roles !== undefined) p.roles = list(input.roles, 8, 40);
  if (input.cities !== undefined) p.cities = list(input.cities, 8, 30);
  if (input.skills !== undefined) p.skills = list(input.skills, 12, 30);
  if (typeof input.remote === 'boolean') p.remote = input.remote;
  else if (input.remote === 'true' || input.remote === 'on') p.remote = true;
  else if (input.remote === 'false' || input.remote === 'off') p.remote = false;
  return p;
}

/**
 * Run one tool. Returns { result, cards?, draft? }:
 * result goes back to the model, cards and draft are shown to the student.
 */
export async function runTool(agent, name, args) {
  const { memory } = agent;
  const a = args && typeof args === 'object' ? args : {};

  if (name === 'search_listings') {
    const base = memory.prefs();
    const want = { ...base, roles: a.query ? [clean(a.query, 60)] : base.roles, cities: a.city ? [clean(a.city, 30)] : [], remote: a.city ? /remote/i.test(a.city) : true, kind: ['internship', 'fulltime'].includes(a.type) ? a.type : a.type === 'any' ? 'both' : base.kind };
    const top = rankFromMemory(memory, want, memory.resume(), 6).filter((s) => s.score > 20).map((s) => s.listing);
    return { result: { found: top.length, listings: top.map(brief), note: top.length ? 'Show these to the student by number, title and company.' : 'Nothing saved matches. Suggest a wider search.' }, cards: top.map(card) };
  }

  if (name === 'update_preferences') {
    const next = tidyPrefs(a, memory.prefs());
    memory.set('prefs', next);
    const top = rankFromMemory(memory, next, memory.resume(), 5).map((s) => s.listing);
    return { result: { saved: true, preferences: { type: next.kind, roles: next.roles, cities: next.cities, remote: next.remote, skills: next.skills }, closest_now: top.map(brief), note: 'Preferences are saved. Tell the student to press "Find matches now" for fresh notes.' }, cards: top.map(card) };
  }

  if (name === 'draft_note') {
    const l = memory.listing(a.listing);
    if (!l) return { result: { saved: false, error: 'No listing has that number.' } };
    const note = stripLinks(clean(a.note, 900));
    if (note.length < 40) return { result: { saved: false, error: 'The note is too short.' } };
    const old = memory.match(l.n);
    const fp = await fingerprint(memory.resume(), memory.prefs());
    memory.saveMatch(l.n, { score: old ? old.score : 50, why: old ? old.why : 'You asked for a note for this listing.', pitch: note, by: 'model', fp });
    return { result: { saved: true, listing: brief(l), note: 'The note is saved on the draft page. Nothing was sent.' }, draft: { n: l.n, title: l.title, company: l.company } };
  }

  return { result: { error: `There is no tool called ${clean(name, 40)}.` } };
}
