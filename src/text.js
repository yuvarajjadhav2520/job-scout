// Small text helpers. Everything that comes from a job board, a model or a
// visitor passes through these before it is stored or shown.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', ndash: '-', mdash: '-', hellip: '...', bull: '-' };

export function decodeEntities(s) {
  return String(s || '').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, code) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 31 && n < 0x10ffff ? String.fromCodePoint(n) : ' ';
    }
    const v = ENTITIES[code.toLowerCase()];
    return v === undefined ? ' ' : v;
  });
}

/** Turn HTML (even HTML that was escaped twice, as Greenhouse sends it) into plain text. */
export function stripHtml(html) {
  let s = String(html || '');
  if (s.indexOf('&lt;') !== -1) s = decodeEntities(s);
  s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|div|li|h[1-6]|br|ul|ol)>/gi, '. ').replace(/<br\s*\/?>/gi, '. ').replace(/<[^>]*>/g, ' ');
  return clean(decodeEntities(s), 20000).replace(/(\s*\.){2,}/g, '.').replace(/\s+\./g, '.');
}

// Control characters and invisible Unicode marks (zero-width spaces, direction
// overrides) are replaced by a space. Built from a string so this file stays plain ASCII.
const INVISIBLE = new RegExp('[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f\\u200b-\\u200f\\u2028-\\u202f\\ufeff]', 'g');

/** Remove control characters, collapse spaces, cap the length. */
export function clean(s, max = 500) {
  const out = String(s == null ? '' : s).replace(INVISIBLE, ' ').replace(/\s+/g, ' ').trim();
  return out.length > max ? out.slice(0, max - 3).trimEnd() + '...' : out;
}

/** Like clean(), but keeps line breaks (for resumes and notes). */
export function cleanMultiline(s, max = 6000) {
  const out = String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(INVISIBLE, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  return out.length > max ? out.slice(0, max) : out;
}

/** Model replies are shown as plain text, so Markdown marks (**bold**, # headings, * bullets) are tidied away. */
export function plainText(s, max = 1200) {
  return cleanMultiline(s, max * 2)
    .replace(/\*\*|__|`/g, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[*\u2022]\s+/gm, '- ')
    .replace(/([^\n])\s+\*\s+(?=[A-Z#(])/g, '$1\n- ')
    .slice(0, max)
    .trim();
}

export function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"'`]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));
}

/** Only https links, never javascript: or data:. Returns '' when the link is not safe. */
export function safeUrl(u) {
  const s = String(u || '').trim();
  if (s.length > 600 || !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:[/?#][^\s<>"'`]*)?$/i.test(s)) return '';
  return s;
}

/** Pick the most useful 400 or so characters of a job description: the part about the work and what is asked. */
export function snippetFrom(text, max = 420) {
  const t = clean(text, 12000);
  if (!t) return '';
  let m = t.search(/\b(responsibilities|requirements|qualifications|what you('|’)?ll do|what you will do|who you are|what we('|’)?re looking for|what we are looking for|must have|minimum qualifications|eligibility|key skills|skills required|about the role|the role)\b/i);
  if (m < 0) m = t.search(/\b(you will|you('|’)ll|skills)\b/i);
  const start = m > 80 ? m : 0;
  return clean(t.slice(start), max);
}

/** Smallest number of years of experience a description asks for. 0 when it does not say. */
export function yearsAsked(text) {
  let min = 0;
  const re = /(\d{1,2})\s*(?:\+|plus|-\s*\d{1,2}|to\s*\d{1,2})?\s*(?:years|yrs)\b/gi;
  let m;
  const t = String(text || '').slice(0, 12000);
  while ((m = re.exec(t))) {
    const n = Number(m[1]);
    if (n > 0 && n < 20 && (min === 0 || n < min)) min = n;
  }
  return min;
}

/** Models sometimes paste links. Notes never need one, so links are removed. */
export function stripLinks(s) {
  return String(s || '').replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[link removed]').replace(/\b[a-z0-9-]+\.(?:com|net|org|io|xyz|ru|example|top|site|info|biz|co|in|app|dev|link|click)\b(?:\/\S*)?/gi, '[link removed]');
}

const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/g;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const ADDRESS_LINE = /^.*\b(address|addr\.?|house no|flat no|h\.?\s?no|door no|plot no|street|road|nagar|colony|apartment|apartments|society|sector \d|pin ?code|pincode|\d{6})\b.*$/gim;

/**
 * The copy of the resume that the public page is allowed to see.
 * Phone numbers, email addresses and address lines are removed before the
 * model ever reads it, so it cannot leak them.
 */
export function redactContact(text) {
  return String(text || '')
    .replace(ADDRESS_LINE, (line) => (/\b(b\.?tech|university|college|institute|school|project|intern|engineer|developer)\b/i.test(line) ? line.replace(/\b\d{6}\b/g, '[removed]') : '[address removed]'))
    .replace(EMAIL, '[email removed]')
    .replace(PHONE, (m) => (m.replace(/\D/g, '').length >= 9 ? '[phone removed]' : m));
}

/** Second net: scrub contact details from anything the public page is about to show. */
export function scrubOutput(text) {
  return String(text || '')
    .replace(EMAIL, '[email removed]')
    .replace(PHONE, (m) => (m.replace(/\D/g, '').length >= 9 ? '[phone removed]' : m));
}

export function words(s) {
  return String(s || '').toLowerCase().match(/[a-z0-9+#.]+/g) || [];
}
