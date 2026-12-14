# Facilitator notes

For the person running the 90-minute workshop. Students follow [HANDOUT.md](HANDOUT.md).

Anything marked **not verified** could not be checked without deploying, which was out of scope for the build. Details are in [TESTED.md](TESTED.md).

## Before the day

Do these in order. The first one matters most.

1. **Publish the repository and do one real deploy.** Steps are at the end of this file. Use a brand-new free Cloudflare account with no card, and a GitHub account that has never used Cloudflare. Walk through HANDOUT.md from step 1 to the end. This is the only way to check the Deploy to Cloudflare button, the free-plan CPU limit and a real Telegram bot. None of the three were exercised during the build.
2. **Fix the handout where the screens differ.** Steps 2 to 9 of the handout describe the Cloudflare and GitHub screens from the documentation, not from a real run. Button names are **not verified**. Correct them after your own run.
3. **If the deploy fails on the Durable Object.** `wrangler.jsonc` uses the newer `exports` block. If the real deploy rejects it, delete the `exports` block and add this in its place, then push and try again:

   ```
   "migrations": [{ "tag": "v1", "new_sqlite_classes": ["JobScoutAgent"] }]
   ```

4. **Refresh the saved listings.** Run `node scripts/capture-feed.mjs` the evening before and push. It rewrites `src/fallback-feed.json`.
5. **Send pre-work to students.** Ask them to do this at home, where each has a different IP address:
   - create a free Cloudflare account with their Gmail and confirm the email;
   - create or check their GitHub account;
   - install Telegram and log in;
   - save their resume as plain text on the laptop.
6. **The deploy link** is `https://deploy.workers.cloudflare.com/?url=https://github.com/farooqchisty-hub/job-scout`. Put it on a slide as a QR code and a short link.

## Venue network checks

Run these on the venue Wi-Fi, on a laptop, before students arrive.

| Open this | Why | If it fails |
| --- | --- | --- |
| `dash.cloudflare.com` | sign-in and deploy | ask IT to allow it, or use hotspots |
| `deploy.workers.cloudflare.com` | the deploy button | same |
| `github.com` | the repository copy | same |
| your own agent at `something.workers.dev` | every student's agent lives on `workers.dev` | this is the one that stops the workshop. Test it early. Whether any Indian network blocks `workers.dev` is **not verified**. |
| `web.telegram.org` | copying the bot token on a laptop | students copy the token on the phone and type it, or send it to themselves by email |

Other points:

- **One shared IP.** 100 sign-ups or logins from one address may trigger extra checks at Cloudflare or GitHub (**not verified**). The pre-work above avoids most of it. Keep two phone hotspots ready.
- **Slow Wi-Fi.** The agent's pages are small (no images, no outside scripts). The deploy itself runs on Cloudflare's side, not on the student's laptop.
- **Phones.** Telegram on the phone can use mobile data. That is fine: the bot talks to Cloudflare, not to the venue network.
- **Builds.** Each student's deploy is one build on their own account. The free plan gives 3,000 build minutes a month and runs one build at a time.

## Timings (90 minutes)

| Minutes | What | Handout |
| --- | --- | --- |
| 0 to 5 | Show your finished agent. Name the four parts: model, tools, memory, trigger. | |
| 5 to 20 | Everyone deploys. Helpers walk the room. | Part A |
| 20 to 30 | Claim it, paste resume, save wishes. | Parts B and C |
| 30 to 37 | Find matches now. Read one match aloud. | Part D |
| 37 to 52 | Telegram bot. | Level 1 |
| 52 to 60 | Draft page. Say it plainly: the agent never sends, you do. | Level 2 |
| 60 to 70 | Public page. Students ask each other's agents questions. | Level 3 |
| 70 to 78 | Chat prompts. Open "How this works" and tie it back to the four parts. | Talk to your agent |
| 78 to 86 | Fill a practice application on the big screen. Students who are ahead do it on their own agent. The rest catch up. | Level 4 |
| 86 to 90 | Wrap up: the resume line, and what to try at home. | |

The rows add up to 90 minutes: 5 + 15 + 10 + 7 + 15 + 8 + 10 + 8 + 8 + 4.

If the room is behind at minute 30, skip Level 2 as a group step. Students can do it alone later. Do not skip Part D.

Level 4 is optional. If the room is behind at minute 78, skip it and give those 8 minutes to students who are catching up.

Students who are stuck on the deploy at minute 25 should pair with a neighbour and catch up at home with the handout.

## Level 4: it fills the application, you press Apply

Optional, for students who finish early. It also works as a short demo on the big screen.

- **What students see.** On any match they click **Fill the application for me**. A practice application form for that job opens, empty. After a few seconds the agent types the answers into the fields, one after another. The student reads them, ticks **I have read every answer and it is true**, and presses **Apply**.
- **It is safe in a room of 100.** The form is served by each student's own agent, behind their own login. Nothing is sent to an employer or to any other site. The application is saved in the agent's memory and listed on the Matches page under **Applications**.
- **The agent never submits.** The Apply button is off until the typing has finished and the student has ticked the box. The server refuses a form without the tick. Say it plainly: on real job sites the same idea works, and a human still presses Apply.
- **Blank fields are on purpose.** Plain code checks the model's answers against the resume. A college, year, skill or link that is not in the resume is thrown away, and the field says "Your agent was not sure. Fill this in yourself." Most students will see this on the link and on "When can you start?". Point at it: this is the honesty rule working.
- **Cost.** One model call the first time for a job, estimated at 15 to 30 neurons (**not measured** with the real model). Opening the same form again costs nothing. If the model is not available, plain code fills in what it can read from the resume, and the page says so.
- **Telegram.** Each match in the Telegram message also links to its practice form. On a phone that is not logged in, the link opens the login page, and after login the student lands on Matches, not on the form.

## Known limits

- **Not deployed.** Everything ran locally with `wrangler dev`. The Deploy to Cloudflare button, Workers Builds, and behaviour under the real free-plan limits are **not verified**.
- **CPU time.** The free plan allows 10 ms of CPU per request. The work is cut into small steps for this reason, and the heaviest pieces were timed on a laptop (ranking 800 listings: 1 to 3 ms; parsing a 1 MB job board: about 2.5 ms). Real behaviour on Cloudflare is **not verified**. If a student sees "Worker exceeded resource limits", they should press the button again.
- **Passphrase check.** It uses 15,000 PBKDF2 rounds to fit the CPU limit. That is weak by normal standards. Wrong guesses are slowed down, and students are told to use four words.
- **One agent per deploy.** There is no passphrase reset. A student who forgets it deploys again under a new name.
- **Few internships in the feeds.** On 14 December 2026 the 80 company boards had 10,255 open roles. 436 were in India or remote and not senior. Only 20 were internships and 45 were entry-level. Himalayas adds remote internships on each run. Students outside software and data will see fewer matches. Say this early so nobody is surprised.
- **Himalayas may slow down a busy room.** Its API has lower limits for calls without a key. If it refuses, the run skips it and finishes with the other sources.
- **Notes can be wrong.** The model writes from the resume, but it can still overstate. Every draft page says "Check every fact".
- **Level 4 answers can be wrong too.** Code checks the short answers word by word against the resume. In the two long answers it only removes a sentence that has a link, a contact detail, or a number that is not in the resume. A model can still overstate in plain words. That is why the student must read and tick before Apply works. How the real model answers the Level 4 question is **not verified**: it was tested with the local stand-in only.
- **Level 4 is a practice form.** It does not fill a form on any real job site. Nothing in this project opens or controls another website.
- **Telegram.** Tested against a local stand-in only. A real bot is **not verified**.
- **First morning message.** A new cron trigger can take up to 15 minutes to become active. The message arrives between 8:00 and 8:10 am India time, and only if there are new good matches (fit score 50 or more) that were not sent before.
- **OpenRouter key.** Tested against a local stand-in only, **not verified against the live API**.
- **Model choice.** `@cf/google/gemma-4-26b-a4b-it` was picked because it resisted an instruction hidden in a listing during tests, where two other models obeyed it. If Cloudflare retires or renames the model, change `MODEL.id` in `src/model.js`.

## How to publish

1. Create a new **public** repository on github.com, for example `job-scout`. Do not add a README or licence from the GitHub screen.
2. Copy the contents of this folder into it. Leave out `node_modules`, `.wrangler` and `.dev.vars` (the `.gitignore` file already does this). Do not add a `.dev.vars.example` or `.env.example` file.
3. Push to the `main` branch.
4. Your button link is:

   ```
   https://deploy.workers.cloudflare.com/?url=https://github.com/YOUR-GITHUB-NAME/job-scout
   ```

5. The repository is https://github.com/farooqchisty-hub/job-scout. README.md (line 1) and HANDOUT.md (step 1) already point at it.
6. Open the button link in a private browser window with a new free Cloudflare account. Deploy. Walk through the handout.
