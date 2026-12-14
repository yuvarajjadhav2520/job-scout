// The HTML pages. The Worker serves them itself: no framework, no build step.
// Rule for this file: anything that came from a job board, a model or a
// visitor is escaped with esc() on the server, or put on the page with
// textContent in the browser. It is never pasted in as HTML.

import { escapeHtml as esc } from './text.js';
import { MODEL, FREE_NEURONS_PER_DAY, OWNER_CALLS_PER_DAY, PUBLIC_CALLS_MAX } from './model.js';
import { TOOLS } from './tools.js';
import { DAILY_TIME_IST, DAILY_CRON_UTC } from './triggers.js';
import { SOURCES } from './sources.js';
import { FIELDS } from './apply.js';

const CSS = `
:root{--ink:#16181d;--soft:#5b6472;--line:#dfe3ea;--bg:#f6f7f9;--card:#fff;--accent:#2f5bea;--accent-ink:#fff;--ok:#157347;--warn:#9a5b00;--bad:#b3261e}
*{box-sizing:border-box}
body{margin:0;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:var(--ink);background:var(--bg)}
a{color:var(--accent)}
header{background:var(--card);border-bottom:1px solid var(--line)}
.bar{max-width:800px;margin:0 auto;padding:12px 16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.brand{font-weight:700;font-size:18px;text-decoration:none;color:var(--ink);margin-right:auto}
nav a{margin-left:14px;text-decoration:none;font-weight:600}
nav a.on{color:var(--ink);border-bottom:2px solid var(--accent)}
main{max-width:800px;margin:0 auto;padding:16px}
h1{font-size:24px;margin:8px 0 4px}h2{font-size:19px;margin:0 0 8px}h3{font-size:16px;margin:0 0 4px}
p{margin:6px 0}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;margin:14px 0}
.muted{color:var(--soft);font-size:14px}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
label{display:block;font-weight:600;margin:12px 0 4px}
input[type=text],input[type=password],input[type=number],textarea,select{width:100%;padding:10px 12px;border:1px solid #b9c0cc;border-radius:8px;font:inherit;background:#fff;color:var(--ink)}
textarea{min-height:120px;resize:vertical}
button,.btn{display:inline-block;padding:10px 16px;border-radius:8px;border:1px solid var(--accent);background:var(--accent);color:var(--accent-ink);font:inherit;font-weight:600;cursor:pointer;text-decoration:none}
button.ghost,.btn.ghost{background:#fff;color:var(--accent)}
button.danger{background:#fff;color:var(--bad);border-color:var(--bad)}
button:disabled{opacity:.55;cursor:wait}
.big{font-size:18px;padding:14px 22px}
.chip{display:inline-block;font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px;background:#e8edff;color:#1d3bb0;margin-right:6px}
.chip.g{background:#e3f4ea;color:var(--ok)}.chip.y{background:#fff1d6;color:var(--warn)}
.note{background:#f3f5f9;border-left:3px solid var(--accent);padding:10px 12px;border-radius:6px;white-space:pre-wrap;margin:8px 0}
.msg{padding:10px 12px;border-radius:10px;margin:8px 0;white-space:pre-wrap;max-width:92%}
.msg.me{background:#e8edff;margin-left:auto}.msg.bot{background:#f3f5f9}
.status{padding:10px 12px;border-radius:8px;margin:10px 0;background:#eef2ff}
.status.ok{background:#e3f4ea;color:var(--ok)}.status.bad{background:#fde8e6;color:var(--bad)}.status.warn{background:#fff1d6;color:var(--warn)}
progress{width:100%;height:10px}
.steps li{margin:4px 0}
.prompt{display:inline-block;margin:4px 6px 0 0;padding:6px 10px;border:1px dashed #9aa6c4;border-radius:999px;font-size:13px;background:#fff;color:var(--ink);cursor:pointer;font-weight:400}
.four{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:0 12px}
code{background:#eef0f4;padding:1px 5px;border-radius:4px;font-size:14px}
footer{max-width:800px;margin:0 auto;padding:8px 16px 32px;color:var(--soft);font-size:13px}
.hide{display:none}
.sticky{position:sticky;top:0;z-index:2;box-shadow:0 2px 8px rgba(22,24,29,.12)}
input.now,textarea.now{outline:2px solid var(--accent);outline-offset:1px;background:#f4f7ff}
input.unsure,textarea.unsure{border-color:var(--warn);background:#fffaf0}
.unsure-note{color:var(--warn);font-size:14px;font-weight:600;margin:4px 0 0}
#apply:disabled{cursor:not-allowed}
`;

// Small helpers shared by every page's script. No template strings in here on
// purpose: this text is itself inside a template string.
const COMMON_JS = `
var $ = function (s, r) { return (r || document).querySelector(s); };
function el(tag, attrs) {
  var e = document.createElement(tag), k;
  attrs = attrs || {};
  for (k in attrs) {
    var v = attrs[k];
    if (k === 'text') e.textContent = v;
    else if (k === 'class') e.className = v;
    else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (var i = 2; i < arguments.length; i++) {
    var kid = arguments[i];
    if (Array.isArray(kid)) kid.forEach(function (x) { if (x != null) e.append(x); });
    else if (kid != null) e.append(kid);
  }
  return e;
}
function safeHref(u) { return /^https:\\/\\//.test(String(u || '')) ? u : '#'; }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
async function api(path, body) {
  var opt = { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', headers: {} };
  if (body !== undefined) { opt.headers['content-type'] = 'application/json'; opt.body = JSON.stringify(body); }
  var r = await fetch(path, opt);
  if (r.status === 401) { location.href = '/login'; throw new Error('Please log in again.'); }
  var d = null;
  try { d = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error((d && d.error) || ('Something went wrong (' + r.status + '). Please try again.'));
  return d;
}
async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) {
    var t = el('textarea'); t.value = text; document.body.append(t); t.select();
    try { document.execCommand('copy'); } catch (e2) {}
    t.remove();
  }
  if (btn) { var old = btn.textContent; btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = old; }, 1500); }
}
function say(node, text, kind) { node.textContent = text; node.className = 'status ' + (kind || ''); node.classList.remove('hide'); }
function kindLabel(k) { return k === 'intern' ? 'Internship' : k === 'newgrad' ? 'Entry level' : 'Role'; }
`;

function layout({ title, nonce, body, script = '', active = '', owner = false }) {
  const nav = owner
    ? `<nav><a href="/" class="${active === 'home' ? 'on' : ''}">Matches</a><a href="/setup" class="${active === 'setup' ? 'on' : ''}">Setup</a><a href="/how" class="${active === 'how' ? 'on' : ''}">How this works</a></nav>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<style nonce="${nonce}">${CSS}</style>
</head>
<body>
<header><div class="bar"><a class="brand" href="/">Job Scout</a>${nav}</div></header>
<main>
${body}
</main>
<footer>This agent never sends email and never submits a job application. You do. It only reads public job-board feeds and writes drafts for you.</footer>
${script ? `<script nonce="${nonce}">${COMMON_JS}\n${script}</script>` : ''}
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Claim and login
// ---------------------------------------------------------------------------

export function claimPage(nonce) {
  return layout({
    title: 'Claim your agent',
    nonce,
    body: `
<h1>Claim your agent</h1>
<p>This address is public. Set a passphrase now so that only you can open your agent.</p>
<div class="card">
  <form id="f">
    <label for="p1">Choose a passphrase (8 characters or more)</label>
    <input id="p1" type="password" autocomplete="new-password" minlength="8" maxlength="200" required>
    <label for="p2">Type it again</label>
    <input id="p2" type="password" autocomplete="new-password" minlength="8" maxlength="200" required>
    <p class="muted">Write it down. There is no "forgot passphrase" link. Do not reuse your Gmail or GitHub password.</p>
    <p><button class="big" type="submit">Claim this agent</button></p>
    <div id="out" class="status hide"></div>
  </form>
</div>`,
    script: `
$('#f').addEventListener('submit', async function (ev) {
  ev.preventDefault();
  var out = $('#out');
  if ($('#p1').value !== $('#p2').value) return say(out, 'The two passphrases are not the same.', 'bad');
  try { await api('/api/claim', { passphrase: $('#p1').value }); location.href = '/setup'; }
  catch (e) { say(out, e.message, 'bad'); }
});`,
  });
}

export function loginPage(nonce) {
  return layout({
    title: 'Open your agent',
    nonce,
    body: `
<h1>Open your agent</h1>
<div class="card">
  <form id="f">
    <label for="p">Your passphrase</label>
    <input id="p" type="password" autocomplete="current-password" maxlength="200" required autofocus>
    <p><button class="big" type="submit">Open</button></p>
    <div id="out" class="status hide"></div>
  </form>
</div>
<p class="muted">Not the owner? There is nothing for you here.</p>`,
    script: `
$('#f').addEventListener('submit', async function (ev) {
  ev.preventDefault();
  try { await api('/api/login', { passphrase: $('#p').value }); location.href = '/'; }
  catch (e) { say($('#out'), e.message, 'bad'); }
});`,
  });
}

// ---------------------------------------------------------------------------
// Home: matches and chat
// ---------------------------------------------------------------------------

const PROMPTS = [
  'Only show me backend roles in Bengaluru',
  'Why did you rank the first one first?',
  'Show me remote internships',
  'I also know SQL and Docker. Favour those.',
  'Draft a shorter, friendlier note for the first match',
  'Which of my projects should I talk about for the top match?',
  'Show me data analyst roles in Pune or Hyderabad',
  'I want full-time roles as well as internships',
  'What skill am I missing for the top three matches?',
  'Find roles at companies that work on AI',
];

export function homePage(nonce, hasResume) {
  return layout({
    title: 'Job Scout: your matches',
    nonce,
    owner: true,
    active: 'home',
    body: `
<h1>Your matches</h1>
${hasResume ? '' : '<div class="status warn">Start here: open <a href="/setup">Setup</a> and paste your resume. Then come back and press the button.</div>'}
<div class="card">
  <p><button id="go" class="big">Find matches now</button></p>
  <div id="prog" class="hide"><progress id="bar" max="1" value="0"></progress><p id="stepline" class="muted"></p></div>
  <div id="runout" class="status hide"></div>
  <p class="muted" id="when"></p>
</div>
<div id="results"></div>
<div class="card">
  <h2>Applications</h2>
  <p class="muted">Practice applications you sent with "Fill the application for me". Nothing here went to an employer.</p>
  <div id="apps" class="muted">None yet.</div>
</div>
<div class="card">
  <h2>Talk to your agent</h2>
  <p class="muted">Ask in plain English. It can search its saved listings, change your preferences, and draft a note. Click an idea to try it:</p>
  <div id="ideas">${PROMPTS.map((p) => `<button type="button" class="prompt">${esc(p)}</button>`).join('')}</div>
  <div id="chat"></div>
  <form id="cf" class="row">
    <input id="ci" type="text" maxlength="500" placeholder="Type a message" autocomplete="off" style="flex:1;min-width:200px">
    <button type="submit" id="cs">Send</button>
    <button type="button" class="ghost" id="cc">Clear chat</button>
  </form>
  <p class="muted" id="use"></p>
</div>`,
    script: `
var busy = false;
function card(it, withNote) {
  var c = el('div', { class: 'card' });
  var head = el('div', {}, el('span', { class: 'chip' + (it.kind === 'intern' ? ' g' : ''), text: kindLabel(it.kind) }));
  if (typeof it.score === 'number') head.append(el('span', { class: 'chip', text: 'Fit ' + it.score + '/100' }));
  if (it.origin === 'bundled') head.append(el('span', { class: 'chip y', text: 'Saved copy, check it is still open' }));
  c.append(head, el('h3', { text: '#' + it.n + '  ' + it.title }), el('p', { class: 'muted', text: it.company + '  |  ' + it.loc }));
  if (it.why) c.append(el('p', { text: it.why }));
  if (withNote && it.pitch) {
    c.append(el('div', { class: 'note', text: it.pitch }));
    if (it.by === 'code') c.append(el('p', { class: 'muted', text: 'This note was written by plain code, not by the model.' }));
  }
  var row = el('div', { class: 'row' },
    el('a', { class: 'btn', href: safeHref(it.url), target: '_blank', rel: 'noopener noreferrer', text: it.src === 'himalayas' ? 'Open the listing on Himalayas' : 'Open the official apply page' }),
    el('a', { class: 'btn ghost', href: '/draft/' + it.n, text: 'Open draft' }),
    el('a', { class: 'btn ghost', href: '/apply/' + it.n, text: 'Fill the application for me' }));
  if (withNote && it.pitch) row.append(el('button', { class: 'ghost', type: 'button', text: 'Copy note', onclick: function (ev) { copyText(it.pitch, ev.target); } }));
  c.append(row);
  if (it.src === 'himalayas') c.append(el('p', { class: 'muted' }, 'Source: ', el('a', { href: safeHref(it.via || 'https://himalayas.app'), target: '_blank', rel: 'noopener noreferrer', text: 'Himalayas (himalayas.app)' }), '. You apply from their page.'));
  return c;
}
function showUsage(u) {
  if (!u) return;
  $('#use').textContent = 'AI use today: about ' + u.neurons + ' of ' + u.free + ' free neurons, ' + u.calls + ' model calls (owner limit ' + u.ownerCap + ' a day). Resets 5:30 am India time.';
}
function render(s) {
  var box = $('#results'); box.textContent = '';
  if (s.ranked.note) box.append(el('div', { class: 'status warn', text: s.ranked.note }));
  s.ranked.items.forEach(function (it) { box.append(card(it, true)); });
  var apps = $('#apps');
  if (s.applications && s.applications.length) {
    apps.textContent = '';
    s.applications.forEach(function (a) { apps.append(el('p', {}, el('a', { href: '/applied/' + a.i, text: a.title + ' at ' + a.company }), el('br'), 'Practice application, sent ' + new Date(a.at).toLocaleString())); });
  }
  $('#when').textContent = s.ranked.at ? ('Last run: ' + new Date(s.ranked.at).toLocaleString() + '. ' + s.listings.total + ' listings saved from ' + s.listings.companies + ' companies.') : 'No run yet.';
  showUsage(s.usage);
}
async function load() {
  var s = await api('/api/state');
  render(s);
  var chat = $('#chat');
  if (!chat.childNodes.length) s.chat.forEach(function (m) { chat.append(el('div', { class: 'msg ' + (m.role === 'user' ? 'me' : 'bot'), text: m.content })); });
  if (s.run && s.run.active) drive();
}
async function stepOnce() {
  for (var tries = 0; tries < 4; tries++) {
    try { return await api('/api/scout/step', {}); }
    catch (e) { if (tries === 3) throw e; await wait(1500 * (tries + 1)); }
  }
}
async function drive() {
  if (busy) return; busy = true;
  var go = $('#go'); go.disabled = true;
  $('#prog').classList.remove('hide'); $('#runout').classList.add('hide');
  try {
    var p = await api('/api/scout/start', {});
    while (p && !p.done) {
      $('#bar').max = p.total; $('#bar').value = p.step;
      $('#stepline').textContent = 'Step ' + (p.step + 1) + ' of ' + p.total + ': ' + p.next + ' ...';
      p = await stepOnce();
    }
    $('#bar').value = $('#bar').max;
    say($('#runout'), (p && p.log && p.log.length ? p.log[p.log.length - 1] + ' ' : '') + 'Done.', 'ok');
    await load();
  } catch (e) { say($('#runout'), e.message + ' Your saved matches are still below.', 'bad'); }
  $('#prog').classList.add('hide'); go.disabled = false; busy = false;
}
$('#go').addEventListener('click', drive);
document.querySelectorAll('.prompt').forEach(function (b) { b.addEventListener('click', function () { $('#ci').value = b.textContent; $('#ci').focus(); }); });
$('#cf').addEventListener('submit', async function (ev) {
  ev.preventDefault();
  var text = $('#ci').value.trim(); if (!text) return;
  var chat = $('#chat'); $('#ci').value = ''; $('#cs').disabled = true;
  chat.append(el('div', { class: 'msg me', text: text }));
  var thinking = el('div', { class: 'msg bot', text: 'Thinking ...' }); chat.append(thinking);
  try {
    var r = await api('/api/chat', { message: text });
    thinking.textContent = r.reply;
    if (r.tools && r.tools.length) chat.append(el('p', { class: 'muted', text: 'Tools used: ' + r.tools.join(', ') }));
    (r.cards || []).forEach(function (c) { chat.append(card(c, false)); });
    if (r.draft) chat.append(el('p', {}, el('a', { class: 'btn ghost', href: '/draft/' + r.draft.n, text: 'Open the draft for ' + r.draft.title })));
    showUsage(r.usage);
  } catch (e) { thinking.textContent = e.message; thinking.className = 'status bad'; }
  $('#cs').disabled = false;
});
$('#cc').addEventListener('click', async function () { try { await api('/api/chat/clear', {}); $('#chat').textContent = ''; } catch (e) {} });
load().catch(function (e) { say($('#runout'), e.message, 'bad'); });`,
  });
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

export function setupPage(nonce, s) {
  const p = s.prefs;
  const pub = s.public;
  const radio = (v, text) => `<label style="font-weight:400;display:inline-block;margin-right:14px"><input type="radio" name="kind" value="${v}" ${p.kind === v ? 'checked' : ''}> ${text}</label>`;
  return layout({
    title: 'Job Scout: setup',
    nonce,
    owner: true,
    active: 'setup',
    body: `
<h1>Setup</h1>

<div class="card" id="base">
  <h2>1. About you</h2>
  <label for="resume">Your resume, as plain text</label>
  <textarea id="resume" maxlength="6000" placeholder="Open your resume, select all, copy, and paste it here." style="min-height:220px">${esc(s.resume)}</textarea>
  <p class="muted">Up to 6,000 characters. It stays inside your own Cloudflare account. Your phone number and address are never shown on the public page.</p>
  <label>What are you looking for?</label>
  <div>${radio('internship', 'Internship')}${radio('fulltime', 'Full-time job')}${radio('both', 'Both')}</div>
  <label for="roles">Roles you want (separate with commas)</label>
  <input id="roles" type="text" maxlength="300" value="${esc(p.roles.join(', '))}" placeholder="software engineer, backend, data analyst">
  <label for="cities">Cities (separate with commas)</label>
  <input id="cities" type="text" maxlength="200" value="${esc(p.cities.join(', '))}" placeholder="Bengaluru, Hyderabad, Pune">
  <label style="font-weight:400"><input id="remote" type="checkbox" ${p.remote ? 'checked' : ''}> Remote roles are fine too</label>
  <label for="skills">Skills to favour (separate with commas)</label>
  <input id="skills" type="text" maxlength="300" value="${esc(p.skills.join(', '))}" placeholder="Python, SQL, React">
  <p><button id="save" class="big">Save</button> <a class="btn ghost" href="/">Go to matches</a></p>
  <div id="saveout" class="status hide"></div>
</div>

<div class="card" id="telegram">
  <h2>2. Level 1: daily matches on Telegram</h2>
  <p>Your own Telegram bot will send you your best three new matches every morning at ${DAILY_TIME_IST} India time. It never sends the same listing twice.</p>
  <div id="tgstate" class="status">Checking ...</div>
  <div id="tgform">
    <label for="token">Bot token from @BotFather</label>
    <input id="token" type="password" autocomplete="off" maxlength="80" placeholder="123456789:AA...">
    <p class="muted">The token is a password for your bot. It is stored inside your agent and is never shown again.</p>
    <p><button id="tgconnect">Connect my bot</button></p>
  </div>
  <div id="tgtools" class="row hide">
    <button id="tgtest" class="ghost">Send a test message</button>
    <button id="tgnow" class="ghost">Send my best three now</button>
    <button id="tgoff" class="danger">Disconnect the bot</button>
  </div>
  <div id="tgout" class="status hide"></div>
</div>

<div class="card" id="public">
  <h2>3. Level 3: a public page for recruiters</h2>
  <p>A page where a recruiter can ask questions about you. The agent answers only from your resume. It never shows your phone number, email or address. It is off until you switch it on.</p>
  <label style="font-weight:400"><input id="pubon" type="checkbox" ${pub.enabled ? 'checked' : ''}> Switch my public page on</label>
  <label for="pubname">Your name, as shown on the page</label>
  <input id="pubname" type="text" maxlength="60" value="${esc(pub.name)}" placeholder="Asha Verma">
  <label for="pubextra">Extra instructions for the public agent (optional, kept private)</label>
  <textarea id="pubextra" maxlength="600" style="min-height:70px" placeholder="Example: I can start an internship from May 2027. I prefer backend roles.">${esc(pub.extra)}</textarea>
  <label for="publimit">Most questions it may answer per day (protects your free AI allowance)</label>
  <input id="publimit" type="number" min="0" max="${PUBLIC_CALLS_MAX}" value="${Number(pub.dailyLimit) || 0}">
  <p><button id="pubsave">Save public page settings</button></p>
  <div id="pubout" class="status hide"></div>
  <p>Your public link: <code id="publink"></code> <button type="button" class="ghost" id="pubcopy">Copy link</button> <a id="pubopen" class="btn ghost" target="_blank" rel="noopener">Open it</a></p>
  <h3>Recent questions</h3>
  <div id="qs" class="muted">None yet.</div>
</div>

<div class="card" id="ownkey">
  <h2>4. Optional: use my own model key</h2>
  <p>Leave this empty and your agent uses the free Workers AI allowance. If you were given an OpenRouter key, paste it here and the agent will call the same open model through OpenRouter instead.</p>
  <div id="keystate" class="status">Checking ...</div>
  <label for="orkey">OpenRouter API key</label>
  <input id="orkey" type="password" autocomplete="off" maxlength="300" placeholder="sk-or-...">
  <label for="ormodel">Model id (leave as it is unless you were told to change it)</label>
  <input id="ormodel" type="text" maxlength="100" value="${esc(s.model.openRouterModel)}">
  <p class="row"><button id="keysave">Save key</button> <button id="keydel" class="danger">Remove key</button></p>
  <p class="muted">The key is stored inside your agent and is never shown again.</p>
  <div id="keyout" class="status hide"></div>
</div>

<div class="card">
  <h2>Leave</h2>
  <p><button id="logout" class="ghost">Log out on this device</button></p>
</div>`,
    script: `
function csv(v) { return v.split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
$('#save').addEventListener('click', async function () {
  var kind = (document.querySelector('input[name=kind]:checked') || {}).value || 'internship';
  try {
    await api('/api/setup', { resume: $('#resume').value, kind: kind, roles: csv($('#roles').value), cities: csv($('#cities').value), remote: $('#remote').checked, skills: csv($('#skills').value) });
    say($('#saveout'), 'Saved. Now go to Matches and press "Find matches now".', 'ok');
  } catch (e) { say($('#saveout'), e.message, 'bad'); }
});
var poll = null;
function showTelegram(t) {
  var st = $('#tgstate');
  if (!t.connected) { say(st, 'No bot connected yet.', ''); $('#tgform').classList.remove('hide'); $('#tgtools').classList.add('hide'); return; }
  $('#tgform').classList.add('hide'); $('#tgtools').classList.remove('hide');
  if (t.linked) {
    say(st, 'Connected to @' + t.bot + ' and linked to ' + (t.chatName || 'your chat') + (t.paused ? '. Daily messages are paused (send /resume to the bot).' : '. You will get your matches every morning.'), 'ok');
    if (poll) { clearInterval(poll); poll = null; }
  } else {
    st.textContent = ''; st.className = 'status warn';
    st.append('Bot @' + t.bot + ' is connected (token ' + t.token + '). One step left: open ', el('a', { href: 'https://t.me/' + encodeURIComponent(t.bot), target: '_blank', rel: 'noopener', text: 't.me/' + t.bot }), ' in Telegram and press Start. This page will notice by itself.');
    if (!poll) poll = setInterval(refreshTelegram, 3000);
  }
}
async function refreshTelegram() { try { showTelegram(await api('/api/telegram/status')); } catch (e) {} }
$('#tgconnect').addEventListener('click', async function () {
  var b = $('#tgconnect'); b.disabled = true;
  try { var t = await api('/api/telegram/connect', { token: $('#token').value.trim() }); $('#token').value = ''; $('#tgout').classList.add('hide'); showTelegram(t); }
  catch (e) { say($('#tgout'), e.message, 'bad'); }
  b.disabled = false;
});
$('#tgtest').addEventListener('click', async function () { try { var r = await api('/api/telegram/test', {}); say($('#tgout'), r.message, 'ok'); } catch (e) { say($('#tgout'), e.message, 'bad'); } });
$('#tgnow').addEventListener('click', async function () { try { var r = await api('/api/telegram/send', {}); say($('#tgout'), r.message, 'ok'); } catch (e) { say($('#tgout'), e.message, 'bad'); } });
$('#tgoff').addEventListener('click', async function () { if (!confirm('Disconnect the bot from this agent?')) return; try { showTelegram(await api('/api/telegram/disconnect', {})); say($('#tgout'), 'Disconnected.', 'ok'); } catch (e) { say($('#tgout'), e.message, 'bad'); } });

var link = location.origin + '/ask';
$('#publink').textContent = link; $('#pubopen').href = '/ask';
$('#pubcopy').addEventListener('click', function (ev) { copyText(link, ev.target); });
$('#pubsave').addEventListener('click', async function () {
  try {
    var r = await api('/api/public', { enabled: $('#pubon').checked, name: $('#pubname').value, extra: $('#pubextra').value, dailyLimit: Number($('#publimit').value) });
    say($('#pubout'), r.enabled ? 'Your public page is ON. Anyone with the link can ask questions.' : 'Your public page is OFF.', r.enabled ? 'ok' : '');
  } catch (e) { say($('#pubout'), e.message, 'bad'); }
});
function showQuestions(list) {
  var box = $('#qs'); if (!list.length) return; box.textContent = '';
  list.forEach(function (q) { box.append(el('p', {}, el('strong', { text: 'Q: ' + q.q }), el('br'), 'A: ' + q.a)); });
}
function showKey(m) { say($('#keystate'), m.hasKey ? 'A key is saved. Your agent is using OpenRouter (' + m.openRouterModel + ').' : 'No key saved. Your agent is using free Workers AI.', m.hasKey ? 'ok' : ''); }
$('#keysave').addEventListener('click', async function () {
  try { var m = await api('/api/modelkey', { key: $('#orkey').value.trim(), model: $('#ormodel').value.trim() }); $('#orkey').value = ''; showKey(m); say($('#keyout'), 'Saved.', 'ok'); }
  catch (e) { say($('#keyout'), e.message, 'bad'); }
});
$('#keydel').addEventListener('click', async function () {
  try { var m = await api('/api/modelkey', { remove: true }); showKey(m); say($('#keyout'), 'Key removed. Back to free Workers AI.', 'ok'); }
  catch (e) { say($('#keyout'), e.message, 'bad'); }
});
$('#logout').addEventListener('click', async function () { try { await api('/api/logout', {}); } catch (e) {} location.href = '/login'; });
api('/api/state').then(function (s) { showTelegram(s.telegram); showQuestions(s.questions); showKey(s.model); }).catch(function () {});`,
  });
}

// ---------------------------------------------------------------------------
// Draft page (Level 2)
// ---------------------------------------------------------------------------

export function draftPage(nonce, listing, match) {
  const subject = `Application: ${listing.title} at ${listing.company}`;
  return layout({
    title: `Draft: ${listing.title}`,
    nonce,
    owner: true,
    body: `
<p><a href="/">&larr; Back to matches</a></p>
<h1>${esc(listing.title)}</h1>
<p class="muted">${esc(listing.company)} | ${esc(listing.loc)}</p>
<div class="status warn"><strong>Your agent never sends email and never submits an application.</strong> Read the note, change it so it sounds like you, then send it yourself.</div>
<div class="card">
  <h2>Your pitch note</h2>
  <textarea id="note" maxlength="2000" style="min-height:200px">${esc(match ? match.pitch : '')}</textarea>
  <p class="muted" id="by">${match ? (match.by === 'code' ? 'Written by plain code. Press the button below for a better one.' : 'Written by the model from your resume. Check every fact.') : 'No note yet.'}</p>
  <p class="row">
    <button id="copy">Copy</button>
    <a id="mail" class="btn ghost" href="#">Open in my mail app</a>
    <button id="ai" class="ghost" type="button">Write a new note with AI</button>
  </p>
  <div id="out" class="status hide"></div>
  <p class="muted">"Open in my mail app" opens a new email with this note in it. You add the address and press send. Many companies only take applications on their own page:</p>
  <p><a class="btn" href="${esc(listing.url)}" target="_blank" rel="noopener noreferrer">${listing.src === 'himalayas' ? 'Open the listing on Himalayas' : 'Open the official apply page'}</a></p>
  ${listing.src === 'himalayas' ? `<p class="muted">Source: <a href="${esc(listing.via || 'https://himalayas.app')}" target="_blank" rel="noopener noreferrer">Himalayas (himalayas.app)</a>. You apply from their page.</p>` : ''}
  ${listing.origin === 'bundled' ? '<p class="muted">This listing is a saved copy from the day this project was built. Check on the official page that it is still open.</p>' : ''}
  <p class="muted">Level 4: watch your agent fill a practice application form for this job. You press Apply.</p>
  <p><a class="btn ghost" href="/apply/${Number(listing.n)}">Fill the application for me</a></p>
</div>
${listing.snip ? `<div class="card"><h2>From the listing</h2><p>${esc(listing.snip)}</p></div>` : ''}
<div id="subject" class="hide">${esc(subject)}</div>`,
    script: `
var N = ${Number(listing.n)};
function mailto() { $('#mail').href = 'mailto:?subject=' + encodeURIComponent($('#subject').textContent) + '&body=' + encodeURIComponent($('#note').value); }
$('#note').addEventListener('input', mailto); mailto();
$('#copy').addEventListener('click', function (ev) { copyText($('#note').value, ev.target); });
$('#ai').addEventListener('click', async function () {
  var b = $('#ai'); b.disabled = true; say($('#out'), 'Writing ...', '');
  try { var r = await api('/api/draft', { n: N }); $('#note').value = r.pitch; mailto(); $('#by').textContent = 'Written by the model from your resume. Check every fact.'; say($('#out'), 'New note written.', 'ok'); }
  catch (e) { say($('#out'), e.message, 'bad'); }
  b.disabled = false;
});`,
  });
}

// ---------------------------------------------------------------------------
// Practice application (Level 4): the agent fills it, the student presses Apply
// ---------------------------------------------------------------------------

export function applyPage(nonce, listing) {
  const field = (f) => `
    <label for="a-${f.key}">${esc(f.label)}</label>
    ${f.long ? `<textarea id="a-${f.key}" maxlength="${f.max}" style="min-height:150px" readonly></textarea>` : `<input id="a-${f.key}" type="text" maxlength="${f.max}" autocomplete="off" readonly>`}
    <p id="u-${f.key}" class="unsure-note hide">Your agent was not sure. Fill this in yourself.</p>`;
  return layout({
    title: `Practice application: ${listing.title}`,
    nonce,
    owner: true,
    body: `
<p><a href="/">&larr; Back to matches</a></p>
<h1>Apply: ${esc(listing.title)}</h1>
<p class="muted">${esc(listing.company)} | ${esc(listing.loc)}</p>
<div class="status warn"><strong>This is a practice form.</strong> It lives inside your own agent. Nothing you send here goes to ${esc(listing.company)} or to any employer. On real job sites the same idea works: an agent fills the form, and a human still reads it and presses Apply.</div>
<div id="agentline" class="status sticky" role="status">Your agent is getting ready ...</div>
<form id="f" class="card" autocomplete="off" novalidate>
  <h2>Application form</h2>
  ${FIELDS.map(field).join('')}
  <p class="muted" id="by"></p>
  <label style="font-weight:400"><input id="truth" type="checkbox" disabled> I have read every answer and it is true</label>
  <p class="row">
    <button id="apply" class="big" type="submit" disabled>Apply</button>
    <button id="again" class="ghost" type="button" disabled>Ask my agent to fill it again</button>
  </p>
  <p class="muted">Your agent cannot press Apply. The button works only after it has finished and you have ticked the box. You can change any answer first.</p>
  <div id="out" class="status hide"></div>
</form>`,
    script: `
var N = ${Number(listing.n)};
var FIELDS = ${JSON.stringify(FIELDS.map((f) => ({ key: f.key, label: f.label })))};
var filling = false, filled = false;
function box(k) { return $('#a-' + k); }
// Apply needs two things: the agent has finished, and the student has ticked the box.
function gate() { $('#apply').disabled = !(filled && !filling && $('#truth').checked); }
function lock(on) {
  FIELDS.forEach(function (f) { box(f.key).readOnly = on; });
  $('#truth').disabled = on; $('#again').disabled = on;
}
// Type by the clock, not by the tick, so a slow or hidden tab still finishes on time.
function typeInto(node, text) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { node.value = text; return wait(150); }
  var total = Math.max(400, Math.min(2600, text.length * 26)), start = Date.now();
  return new Promise(function (done) {
    (function tick() {
      var shown = Math.min(text.length, Math.ceil((Date.now() - start) / total * text.length));
      node.value = text.slice(0, shown);
      node.scrollTop = node.scrollHeight;
      if (shown >= text.length) return done();
      setTimeout(tick, 26);
    })();
  });
}
async function fill(fresh) {
  if (filling) return;
  filling = true; filled = false;
  var line = $('#agentline');
  $('#truth').checked = false; lock(true); gate();
  $('#out').classList.add('hide'); $('#by').textContent = '';
  FIELDS.forEach(function (f) { box(f.key).value = ''; box(f.key).classList.remove('now', 'unsure'); $('#u-' + f.key).classList.add('hide'); });
  say(line, 'Your agent is reading your resume and this job ...', 'sticky');
  var r = null;
  try { r = await api('/api/apply/fill', fresh ? { n: N, fresh: true } : { n: N }); }
  catch (e) { say(line, e.message + ' You can fill the form in yourself.', 'bad sticky'); }
  if (r) {
    for (var i = 0; i < FIELDS.length; i++) {
      var f = FIELDS[i], node = box(f.key), text = String(r.fields[f.key] || '');
      node.classList.add('now');
      try { node.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
      if (text) {
        say(line, 'Your agent is filling: ' + f.label, 'sticky');
        await typeInto(node, text);
      } else {
        say(line, 'Your agent is not sure about: ' + f.label, 'warn sticky');
        node.classList.add('unsure'); $('#u-' + f.key).classList.remove('hide');
        await wait(500);
      }
      node.classList.remove('now');
      await wait(200);
    }
    var blank = r.unsure.length;
    say(line, 'Your agent has finished. ' + (blank ? 'It left ' + blank + (blank === 1 ? ' field' : ' fields') + ' blank because it was not sure. ' : '') + 'Read every answer, fix what is not right, tick the box, then press Apply yourself.', 'ok sticky');
    $('#by').textContent = [r.by === 'code' ? 'Filled by plain code from your resume, not by the model.' : 'Written by the model from your resume. It can be wrong.', r.note, r.reused ? 'These answers were saved from last time, so this cost nothing.' : ''].filter(Boolean).join(' ');
  }
  filling = false; filled = true; lock(false); gate();
}
FIELDS.forEach(function (f) {
  box(f.key).addEventListener('input', function () {
    if (box(f.key).value.trim()) { box(f.key).classList.remove('unsure'); $('#u-' + f.key).classList.add('hide'); }
  });
});
$('#truth').addEventListener('change', gate);
$('#again').addEventListener('click', function () { if (confirm('Clear the form and ask your agent to fill it again? This uses one more AI call.')) fill(true); });
$('#f').addEventListener('submit', async function (ev) {
  ev.preventDefault();
  if (!filled || filling || !$('#truth').checked) return;
  var answers = {};
  FIELDS.forEach(function (f) { answers[f.key] = box(f.key).value; });
  $('#apply').disabled = true;
  try { var r = await api('/api/apply/submit', { n: N, confirmed: $('#truth').checked, answers: answers }); location.href = '/applied/' + r.id; }
  catch (e) { say($('#out'), e.message, 'bad'); gate(); }
});
fill(false);`,
  });
}

export function appliedPage(nonce, app) {
  const row = (f) => `<h3>${esc(f.label)}</h3><div class="note">${app.answers[f.key] ? esc(app.answers[f.key]) : '<span class="muted">(left blank)</span>'}</div>`;
  return layout({
    title: `Practice application sent: ${app.title}`,
    nonce,
    owner: true,
    body: `
<p><a href="/">&larr; Back to matches</a></p>
<h1>Practice application sent</h1>
<div class="status ok"><strong>Practice application sent. Nothing went to an employer.</strong> It is saved in your agent's memory and listed on your Matches page under Applications.</div>
<p class="muted">${esc(app.title)} | ${esc(app.company)} | ${esc(app.loc)} | sent <span id="at"></span></p>
<div class="card">
  <h2>What just happened</h2>
  <p>Your agent filled the form. You read it, and you pressed Apply. On real job sites the same idea works, and a human still presses Apply.</p>
  <p>To apply for real, open the company's own page and use these answers as your starting point:</p>
  <p><a class="btn" href="${esc(app.url)}" target="_blank" rel="noopener noreferrer">Open the real listing</a> <a class="btn ghost" href="/draft/${Number(app.n)}">Open my note for this job</a></p>
</div>
<div class="card">
  <h2>What you sent</h2>
  ${FIELDS.map(row).join('')}
</div>`,
    script: `
$('#at').textContent = new Date(${Number(app.at) || 0}).toLocaleString();`,
  });
}

// ---------------------------------------------------------------------------
// How this works (the four parts of an agent)
// ---------------------------------------------------------------------------

export function howPage(nonce, s) {
  const plain = { search_listings: 'look through the listings it has saved', update_preferences: 'change what you want (roles, cities, skills)', draft_note: 'save a pitch note on a draft page (it never sends it)' };
  const tools = TOOLS.map((t) => `<li><code>${esc(t.function.name)}</code>: ${esc(plain[t.function.name] || t.function.description)}</li>`).join('');
  return layout({
    title: 'How this agent works',
    nonce,
    owner: true,
    active: 'how',
    body: `
<h1>How this agent works</h1>
<p>Every agent has four parts. Here they are in yours, with live numbers.</p>
<div class="four">
  <div class="card">
    <h2>1. Model</h2>
    <p class="muted">The brain. It reads and writes text. File: <code>src/model.js</code></p>
    <p>Now using: <strong>${esc(s.model.provider === 'openrouter' ? 'OpenRouter' : s.model.provider === 'stub' ? 'Test stub' : 'Workers AI')}</strong><br><code>${esc(s.model.name)}</code></p>
    <p>Today: about <strong>${Number(s.usage.neurons)}</strong> of ${FREE_NEURONS_PER_DAY} free neurons, ${Number(s.usage.calls)} calls. A neuron is Cloudflare's unit of AI work.</p>
    <p class="muted">Daily limits: ${OWNER_CALLS_PER_DAY} calls for you, ${Number(s.public.dailyLimit) || 0} for the public page.</p>
  </div>
  <div class="card">
    <h2>2. Tools</h2>
    <p class="muted">Things it can do, not just say. File: <code>src/tools.js</code></p>
    <ul class="steps">${tools}</ul>
    <p class="muted">It has no tool to send email or to apply. You do those.</p>
  </div>
  <div class="card">
    <h2>3. Memory</h2>
    <p class="muted">What it remembers. A small database inside your Cloudflare account. File: <code>src/memory.js</code></p>
    <ul class="steps">
      <li>Your resume: ${s.hasResume ? 'saved' : 'not saved yet'}</li>
      <li>Listings saved: ${Number(s.listings.total)} from ${Number(s.listings.companies)} companies (${Number(s.listings.intern)} internships, ${Number(s.listings.newgrad)} entry level)</li>
      <li>Matches with notes: ${Number(s.ranked.items.length)}</li>
      <li>Chat turns remembered: ${Number(s.chat.length)}</li>
      <li>Listings already sent to Telegram: ${Number(s.sentCount)}</li>
      <li>Practice applications you sent: ${Number(s.applications.length)}</li>
    </ul>
  </div>
  <div class="card">
    <h2>4. Trigger</h2>
    <p class="muted">What wakes it up. File: <code>src/triggers.js</code></p>
    <ul class="steps">
      <li>A clock: every day at ${DAILY_TIME_IST} India time (cron <code>${DAILY_CRON_UTC}</code>, UTC). Next: <span id="next"></span></li>
      <li>You: the "Find matches now" button and the chat box</li>
      <li>Telegram: commands you send to your bot</li>
      <li>A recruiter: a question on your public page</li>
    </ul>
    <p class="muted">Last run: <span id="last"></span></p>
  </div>
</div>
<div class="card">
  <h2>What happens when you press "Find matches now"</h2>
  <ol class="steps">
    <li><strong>Trigger:</strong> your click starts a run.</li>
    <li><strong>Tools (plain code):</strong> it reads public job boards of ${SOURCES.length} companies, a few on each run, plus remote roles from Himalayas. It saves them in memory.</li>
    <li><strong>Plain code filter:</strong> it scores every saved listing against what you asked for. No AI yet, so this costs nothing.</li>
    <li><strong>Model:</strong> one call. It gets your resume and the best 8 listings, ranks them and writes the notes.</li>
    <li><strong>Memory:</strong> notes are saved, so asking again costs nothing until your resume or wishes change.</li>
  </ol>
  <p class="muted">Sources: public job-board APIs of Greenhouse, Lever and Ashby, and the Himalayas remote jobs API. It never reads LinkedIn, Internshala or Naukri.</p>
</div>
<div class="card">
  <h2>What happens when you press "Fill the application for me"</h2>
  <ol class="steps">
    <li><strong>Trigger:</strong> your click opens a practice application form. It is empty.</li>
    <li><strong>Model:</strong> one call. It gets your resume and the job, and writes the answers.</li>
    <li><strong>Plain code check:</strong> an answer that is not in your resume is thrown away. That field stays blank for you.</li>
    <li><strong>Your browser:</strong> the answers are typed into the form while you watch.</li>
    <li><strong>You:</strong> you read every answer, tick the box and press Apply. The agent cannot press it.</li>
    <li><strong>Memory:</strong> the application is saved. Nothing is sent to an employer.</li>
  </ol>
  <p class="muted">File: <code>src/apply.js</code>. The form is a practice form inside your own agent.</p>
</div>`,
    script: `
$('#next').textContent = new Date(${Number(s.nextRun)}).toLocaleString();
$('#last').textContent = ${Number(s.lastRun.at) || 0} ? new Date(${Number(s.lastRun.at) || 0}).toLocaleString() + ' (${s.lastRun.trigger === 'cron' ? 'daily clock' : 'button'})' : 'never';`,
  });
}

// ---------------------------------------------------------------------------
// Public page for recruiters (Level 3)
// ---------------------------------------------------------------------------

export function askPage(nonce, name) {
  const who = name || 'this candidate';
  return layout({
    title: `Ask about ${who}`,
    nonce,
    body: `
<h1>Ask about ${esc(who)}</h1>
<p>This is an AI agent that answers questions about ${esc(who)}, using only their resume. It will not share a phone number, email or address. If something is not in the resume, it will say so.</p>
<div class="card">
  <div id="chat"></div>
  <form id="f" class="row">
    <input id="q" type="text" maxlength="300" placeholder="For example: What projects have they built?" autocomplete="off" style="flex:1;min-width:200px" required>
    <button type="submit" id="b">Ask</button>
  </form>
  <p class="muted">Answers are written by an AI model and can be wrong. Please check important facts with the candidate. Questions are shown to the candidate.</p>
</div>`,
    script: `
$('#f').addEventListener('submit', async function (ev) {
  ev.preventDefault();
  var q = $('#q').value.trim(); if (!q) return;
  var chat = $('#chat'); $('#q').value = ''; $('#b').disabled = true;
  chat.append(el('div', { class: 'msg me', text: q }));
  var a = el('div', { class: 'msg bot', text: 'Thinking ...' }); chat.append(a);
  try {
    var r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q: q }) });
    var d = await r.json();
    a.textContent = d.answer || d.error || 'No answer. Please try again.';
  } catch (e) { a.textContent = 'The network dropped. Please try again.'; }
  $('#b').disabled = false;
});`,
  });
}

export function messagePage(nonce, title, text) {
  return layout({ title, nonce, body: `<h1>${esc(title)}</h1><p>${esc(text)}</p><p><a href="/">Go to the start page</a></p>` });
}
