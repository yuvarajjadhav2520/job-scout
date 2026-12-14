// The Worker's front door. It does two things:
//   1. passes every web request to the agent
//   2. wakes the agent when the daily clock (cron trigger) fires
//
// The agent itself lives in src/agent.js. Start reading there.

export { JobScoutAgent } from './agent.js';

/** There is exactly one agent per deployment, and it is always called "agent". */
function agentOf(env) {
  return env.AGENT.get(env.AGENT.idFromName('agent'));
}

export default {
  async fetch(request, env) {
    return agentOf(env).fetch(request);
  },

  // TRIGGER: runs on the schedule in wrangler.jsonc ("30 2 * * *" = 8:00 am India time).
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(agentOf(env).cron());
  },
};
