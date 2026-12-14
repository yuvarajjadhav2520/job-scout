// ============================================================================
// PART 4 OF 4: TRIGGER
// ============================================================================
// What makes the agent start working when nobody is looking at it.
//
// 1. A cron trigger (set in wrangler.jsonc: "30 2 * * *") wakes the Worker
//    every day at 02:30 UTC, which is 8:00 am India time.
// 2. The Worker calls onCron() below. It plans a run and sets an alarm.
// 3. Each time the alarm rings, onAlarm() does ONE small step of the run and
//    sets the next alarm. Small steps keep every wake-up inside the free
//    plan's limits (10 ms of CPU, 50 outgoing requests).
//
// The other triggers are people: the "Find matches now" button, a chat
// message, a Telegram command, a recruiter's question.

import { planRun } from './scout.js';

export const DAILY_CRON_UTC = '30 2 * * *';
export const DAILY_TIME_IST = '8:00 am';
const STALE_AFTER_MS = 45 * 60 * 1000;

/** Called once a day by the cron trigger. */
export async function onCron(agent) {
  const { memory } = agent;
  if (!memory.get('owner', null) || !memory.resume()) return 'skipped: this agent has no owner or no resume yet';
  // Start a few minutes late, at a different minute for every agent, so that
  // a whole class of agents does not hit the job boards in the same second.
  let jitter = memory.get('jitter_seconds', null);
  if (jitter === null) {
    jitter = Math.floor(Math.random() * 600);
    memory.set('jitter_seconds', jitter);
  }
  if (agent.env.TEST_NO_JITTER) jitter = 0; // local tests only: start at once
  const run = planRun(memory, 'cron');
  run.startedAt = Date.now() + jitter * 1000;
  memory.set('run', run);
  await agent.ctx.storage.setAlarm(run.startedAt);
  return `planned ${run.steps.length} steps, starting in ${jitter}s`;
}

/** Called every time the alarm rings: do one step, then ring again. */
export async function onAlarm(agent) {
  const { memory } = agent;
  const run = memory.get('run', null);
  if (!run || run.done || run.trigger !== 'cron') return;
  if (Date.now() - run.startedAt > STALE_AFTER_MS) {
    run.done = true;
    memory.set('run', run);
    return;
  }
  const p = await agent.step();
  if (!p.done) await agent.ctx.storage.setAlarm(Date.now() + 400);
}

export function nextDailyRun(now = Date.now()) {
  const d = new Date(now);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 2, 30, 0);
  return next > now ? next : next + 86400000;
}
