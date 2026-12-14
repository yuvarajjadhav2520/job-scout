// ============================================================================
// PART 3 OF 4: MEMORY
// ============================================================================
// What the agent remembers between visits. It is one small SQLite database
// that lives inside this agent's Durable Object. Nothing is shared with any
// other student's agent. Secrets (passphrase hash, Telegram token, model key)
// stay in here and are never sent to the browser.

const SCHEMA = `
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS listings (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL,
  src TEXT NOT NULL,
  company TEXT NOT NULL,
  title TEXT NOT NULL,
  loc TEXT NOT NULL,
  url TEXT NOT NULL,
  kind TEXT NOT NULL,
  remote INTEGER NOT NULL DEFAULT 0,
  snip TEXT NOT NULL DEFAULT '',
  exp INTEGER NOT NULL DEFAULT 0,
  posted INTEGER NOT NULL DEFAULT 0,
  via TEXT NOT NULL DEFAULT '',
  origin TEXT NOT NULL DEFAULT 'live',
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS listings_source ON listings(source);
CREATE TABLE IF NOT EXISTS matches (n INTEGER PRIMARY KEY, score INTEGER NOT NULL, why TEXT NOT NULL, pitch TEXT NOT NULL, by TEXT NOT NULL, fp TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sent (id TEXT PRIMARY KEY, sent_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS chat (i INTEGER PRIMARY KEY AUTOINCREMENT, role TEXT NOT NULL, content TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS questions (i INTEGER PRIMARY KEY AUTOINCREMENT, q TEXT NOT NULL, a TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS usage (day TEXT NOT NULL, bucket TEXT NOT NULL, calls INTEGER NOT NULL DEFAULT 0, tokens_in INTEGER NOT NULL DEFAULT 0, tokens_out INTEGER NOT NULL DEFAULT 0, neurons REAL NOT NULL DEFAULT 0, PRIMARY KEY (day, bucket));
CREATE TABLE IF NOT EXISTS fills (n INTEGER PRIMARY KEY, fp TEXT NOT NULL, fields TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS applications (i INTEGER PRIMARY KEY AUTOINCREMENT, n INTEGER NOT NULL, title TEXT NOT NULL, company TEXT NOT NULL, loc TEXT NOT NULL, url TEXT NOT NULL, answers TEXT NOT NULL, at INTEGER NOT NULL);
`;

export const DEFAULT_PREFS = { kind: 'internship', roles: [], cities: [], remote: true, skills: [] };
export const DEFAULT_PUBLIC = { enabled: false, name: '', extra: '', contact: '', dailyLimit: 40 };

const LISTING_COLS = 'n, id, source, src, company, title, loc, url, kind, remote, snip, exp, posted, via, origin';

export class Memory {
  /** @param {SqlStorage} sql */
  constructor(sql) {
    this.sql = sql;
    this.sql.exec(SCHEMA);
  }

  // ----- small named values -----
  get(key, fallback = null) {
    const rows = this.sql.exec('SELECT value FROM kv WHERE key = ?', key).toArray();
    if (!rows.length) return fallback;
    try {
      return JSON.parse(rows[0].value);
    } catch {
      return fallback;
    }
  }
  set(key, value) {
    this.sql.exec('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, JSON.stringify(value));
  }
  del(key) {
    this.sql.exec('DELETE FROM kv WHERE key = ?', key);
  }

  // ----- the student's profile -----
  resume() {
    return this.get('resume', '');
  }
  prefs() {
    return { ...DEFAULT_PREFS, ...this.get('prefs', {}) };
  }
  publicSettings() {
    return { ...DEFAULT_PUBLIC, ...this.get('public', {}) };
  }

  // ----- sessions -----
  addSession(tokenHash, expires) {
    this.sql.exec('DELETE FROM sessions WHERE expires < ?', Date.now());
    this.sql.exec('INSERT OR REPLACE INTO sessions (token_hash, expires) VALUES (?, ?)', tokenHash, expires);
  }
  hasSession(tokenHash) {
    return this.sql.exec('SELECT 1 FROM sessions WHERE token_hash = ? AND expires > ?', tokenHash, Date.now()).toArray().length > 0;
  }
  dropSession(tokenHash) {
    this.sql.exec('DELETE FROM sessions WHERE token_hash = ?', tokenHash);
  }

  // ----- listings cache -----
  countListings() {
    return this.sql.exec('SELECT COUNT(*) AS c FROM listings').one().c;
  }
  listingStats() {
    return this.sql.exec("SELECT COUNT(*) AS total, SUM(kind = 'intern') AS intern, SUM(kind = 'newgrad') AS newgrad, SUM(origin = 'bundled') AS bundled, COUNT(DISTINCT company) AS companies FROM listings").one();
  }
  /** Insert or refresh listings from one source. Returns how many were new. */
  saveListings(sourceKey, listings, origin, now = Date.now()) {
    let fresh = 0;
    for (const l of listings) {
      const before = this.sql.exec('SELECT n FROM listings WHERE id = ?', l.id).toArray();
      if (before.length) {
        if (origin === 'bundled') continue;
        this.sql.exec(
          "UPDATE listings SET last_seen = ?, origin = 'live', title = ?, loc = ?, url = ?, kind = ?, remote = ?, snip = CASE WHEN ? != '' THEN ? ELSE snip END, exp = CASE WHEN ? > 0 THEN ? ELSE exp END WHERE id = ?",
          now, l.title, l.loc, l.url, l.kind, l.remote ? 1 : 0, l.snip || '', l.snip || '', l.exp || 0, l.exp || 0, l.id,
        );
      } else {
        this.sql.exec(
          'INSERT INTO listings (id, source, src, company, title, loc, url, kind, remote, snip, exp, posted, via, origin, first_seen, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          l.id, sourceKey, l.src, l.company, l.title, l.loc, l.url, l.kind, l.remote ? 1 : 0, l.snip || '', l.exp || 0, l.posted || 0, l.via || '', origin, now, now,
        );
        fresh++;
      }
    }
    return fresh;
  }
  /** After a full live read of a source, forget its listings that were not seen (they have closed). */
  dropUnseen(sourceKey, since) {
    const gone = this.sql.exec('SELECT n FROM listings WHERE source = ? AND last_seen < ?', sourceKey, since).toArray();
    for (const g of gone) {
      this.sql.exec('DELETE FROM matches WHERE n = ?', g.n);
      this.sql.exec('DELETE FROM fills WHERE n = ?', g.n);
    }
    this.sql.exec('DELETE FROM listings WHERE source = ? AND last_seen < ?', sourceKey, since);
    return gone.length;
  }
  /** Every listing, without its description. Small rows, cheap to read. */
  listingHeads() {
    return this.sql.exec('SELECT n, company, title, loc, kind, remote, exp, posted FROM listings').toArray();
  }
  /** Descriptions for a few listings: Map(number -> text). At most 60 numbers. */
  snippets(numbers) {
    const ns = numbers.slice(0, 60).map((n) => Number(n) || 0);
    const out = new Map();
    if (!ns.length) return out;
    for (const r of this.sql.exec(`SELECT n, snip FROM listings WHERE n IN (${ns.map(() => '?').join(',')})`, ...ns)) out.set(r.n, r.snip);
    return out;
  }
  listing(n) {
    const rows = this.sql.exec(`SELECT ${LISTING_COLS} FROM listings WHERE n = ?`, Number(n) || 0).toArray();
    return rows[0] || null;
  }
  setDetail(n, snip, exp) {
    this.sql.exec('UPDATE listings SET snip = ?, exp = ? WHERE n = ?', snip, exp || 0, n);
  }

  // ----- matches (the notes the agent wrote) -----
  match(n) {
    const rows = this.sql.exec('SELECT n, score, why, pitch, by, fp, updated FROM matches WHERE n = ?', Number(n) || 0).toArray();
    return rows[0] || null;
  }
  saveMatch(n, m) {
    this.sql.exec(
      'INSERT INTO matches (n, score, why, pitch, by, fp, updated) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(n) DO UPDATE SET score = excluded.score, why = excluded.why, pitch = excluded.pitch, by = excluded.by, fp = excluded.fp, updated = excluded.updated',
      n, Math.round(m.score) || 0, m.why || '', m.pitch || '', m.by || 'code', m.fp || '', Date.now(),
    );
  }
  /** The ranked list from the last run, joined with listings and notes. */
  ranked() {
    const ranking = this.get('ranking', null);
    if (!ranking || !Array.isArray(ranking.order)) return { at: 0, items: [], note: '' };
    const items = [];
    for (const n of ranking.order) {
      const l = this.listing(n);
      const m = this.match(n);
      if (l && m) items.push({ ...l, score: m.score, why: m.why, pitch: m.pitch, by: m.by });
    }
    return { at: ranking.at, items, note: ranking.note || '', usedModel: !!ranking.usedModel };
  }

  // ----- Telegram: what was already sent -----
  wasSent(id) {
    return this.sql.exec('SELECT 1 FROM sent WHERE id = ?', id).toArray().length > 0;
  }
  markSent(id) {
    this.sql.exec('INSERT OR IGNORE INTO sent (id, sent_at) VALUES (?, ?)', id, Date.now());
  }

  // ----- chat memory (last few turns only) -----
  addChat(role, content) {
    this.sql.exec('INSERT INTO chat (role, content, at) VALUES (?, ?, ?)', role, content, Date.now());
    this.sql.exec('DELETE FROM chat WHERE i <= (SELECT MAX(i) FROM chat) - 40');
  }
  recentChat(limit = 8) {
    return this.sql.exec('SELECT role, content FROM chat ORDER BY i DESC LIMIT ?', limit).toArray().reverse();
  }
  clearChat() {
    this.sql.exec('DELETE FROM chat');
  }

  // ----- public page log (so the owner can see what was asked) -----
  addQuestion(q, a) {
    this.sql.exec('INSERT INTO questions (q, a, at) VALUES (?, ?, ?)', q, a, Date.now());
    this.sql.exec('DELETE FROM questions WHERE i <= (SELECT MAX(i) FROM questions) - 30');
  }
  recentQuestions(limit = 15) {
    return this.sql.exec('SELECT q, a, at FROM questions ORDER BY i DESC LIMIT ?', limit).toArray();
  }

  // ----- Level 4: practice applications -----
  /** The answers the model wrote for one listing's form, kept so that opening the form again costs nothing. */
  fill(n) {
    const rows = this.sql.exec('SELECT fp, fields FROM fills WHERE n = ?', Number(n) || 0).toArray();
    if (!rows.length) return null;
    try {
      return { fp: rows[0].fp, fields: JSON.parse(rows[0].fields) };
    } catch {
      return null;
    }
  }
  saveFill(n, fp, fields) {
    this.sql.exec('INSERT INTO fills (n, fp, fields, at) VALUES (?, ?, ?, ?) ON CONFLICT(n) DO UPDATE SET fp = excluded.fp, fields = excluded.fields, at = excluded.at', n, fp, JSON.stringify(fields), Date.now());
    this.sql.exec('DELETE FROM fills WHERE n NOT IN (SELECT n FROM fills ORDER BY at DESC LIMIT 20)');
  }
  /** Save a practice application the student sent. Returns its number. The last 30 are kept. */
  addApplication(l, answers) {
    this.sql.exec('INSERT INTO applications (n, title, company, loc, url, answers, at) VALUES (?, ?, ?, ?, ?, ?, ?)', l.n, l.title, l.company, l.loc, l.url, JSON.stringify(answers), Date.now());
    this.sql.exec('DELETE FROM applications WHERE i <= (SELECT MAX(i) FROM applications) - 30');
    return this.sql.exec('SELECT MAX(i) AS i FROM applications').one().i;
  }
  application(i) {
    const rows = this.sql.exec('SELECT i, n, title, company, loc, url, answers, at FROM applications WHERE i = ?', Number(i) || 0).toArray();
    if (!rows.length) return null;
    let answers = {};
    try {
      answers = JSON.parse(rows[0].answers) || {};
    } catch {}
    return { ...rows[0], answers };
  }
  /** The list for the dashboard: job and time, without the answers. */
  recentApplications(limit = 15) {
    return this.sql.exec('SELECT i, n, title, company, at FROM applications ORDER BY i DESC LIMIT ?', limit).toArray();
  }

  // ----- model use per day (keeps the free allowance safe) -----
  usage(day, bucket) {
    const rows = this.sql.exec('SELECT calls, tokens_in, tokens_out, neurons FROM usage WHERE day = ? AND bucket = ?', day, bucket).toArray();
    return rows[0] || { calls: 0, tokens_in: 0, tokens_out: 0, neurons: 0 };
  }
  addUsage(day, bucket, tokensIn, tokensOut, neurons) {
    this.sql.exec(
      'INSERT INTO usage (day, bucket, calls, tokens_in, tokens_out, neurons) VALUES (?, ?, 1, ?, ?, ?) ON CONFLICT(day, bucket) DO UPDATE SET calls = calls + 1, tokens_in = tokens_in + excluded.tokens_in, tokens_out = tokens_out + excluded.tokens_out, neurons = neurons + excluded.neurons',
      day, bucket, tokensIn, tokensOut, neurons,
    );
    this.sql.exec('DELETE FROM usage WHERE day < ?', new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10));
  }
  usageToday(day) {
    const r = this.sql.exec('SELECT COALESCE(SUM(calls), 0) AS calls, COALESCE(SUM(neurons), 0) AS neurons FROM usage WHERE day = ?', day).one();
    return { calls: r.calls, neurons: Math.round(r.neurons) };
  }
}
