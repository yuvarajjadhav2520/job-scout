// Who is the owner? The address of this agent is public, so the first visitor
// sets a passphrase and after that every owner page and owner API needs it.
// Only a salted hash of the passphrase is stored.

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

// PBKDF2 with 15,000 rounds. That is low by server standards. It is chosen so
// that a login fits in the Cloudflare free plan's CPU time. The real defence
// against guessing is the slow-down in checkThrottle() below.
const ROUNDS = 15000;
export const SESSION_DAYS = 30;
export const COOKIE = 'scout_session';

export function randomHex(bytes = 32) {
  return hex(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function sha256(text) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

export async function hashPassphrase(passphrase, saltHex) {
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, key, 256));
}

/** Compare two strings without leaking where they differ. */
export function sameString(a, b) {
  const x = enc.encode(String(a));
  const y = enc.encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

export function readCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}

export function sessionCookie(token, secure, maxAgeSeconds = SESSION_DAYS * 86400) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure ? '; Secure' : ''}`;
}

/** After five wrong guesses, each new guess must wait: 2s, 4s, 8s ... up to 60s. */
export function checkThrottle(memory) {
  const t = memory.get('login_throttle', { fails: 0, next: 0 });
  const wait = t.next - Date.now();
  return wait > 0 ? Math.ceil(wait / 1000) : 0;
}

export function recordLogin(memory, ok) {
  if (ok) return memory.set('login_throttle', { fails: 0, next: 0 });
  const t = memory.get('login_throttle', { fails: 0, next: 0 });
  const fails = t.fails + 1;
  const delay = fails >= 5 ? Math.min(60, 2 ** (fails - 4)) * 1000 : 0;
  memory.set('login_throttle', { fails, next: Date.now() + delay });
}

/** A POST must come from this agent's own pages, not from another website. */
export function sameOrigin(request) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin) return origin === url.origin;
  const site = request.headers.get('sec-fetch-site');
  return !site || site === 'same-origin' || site === 'none';
}
