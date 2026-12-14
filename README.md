[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/farooqchisty-hub/job-scout)

# Job Scout

Your own agent that looks for internships and jobs for you. It runs in your own free Cloudflare account. No card is needed and you write no code.

Press the button above. In about two minutes you have a private web address with:

- a setup page where you paste your resume and say what you want;
- a **Find matches now** button that ranks real, open roles and writes a short pitch note for each;
- a Telegram bot that sends your best three new matches every morning at 8:00 am India time;
- a draft page for each match, with a Copy button and an "Open in my mail app" link;
- a practice application form for each match, which the agent fills in while you watch. You read it and you press Apply;
- an optional public page where a recruiter can ask questions and the agent answers only from your resume;
- a chat box where the agent can use its own tools.

**The agent never sends email and never submits a job application. You do.**

Student steps are in [HANDOUT.md](HANDOUT.md). Workshop notes are in [FACILITATOR.md](FACILITATOR.md). What was tested, and what was not, is in [TESTED.md](TESTED.md).

The button deploys this repository: https://github.com/farooqchisty-hub/job-scout

## The four parts of the agent

| Part | What it is | File |
| --- | --- | --- |
| Model | The brain. Workers AI, model `@cf/google/gemma-4-26b-a4b-it`. One function, `callModel`, is the only place a model is called. | `src/model.js` |
| Tools | Things the model can ask for: `search_listings`, `update_preferences`, `draft_note`. | `src/tools.js` |
| Memory | One SQLite database inside a Durable Object: resume, wishes, listings, notes, chat, practice applications, usage. | `src/memory.js` |
| Trigger | What wakes it: the daily clock (cron), your button, a Telegram command, a recruiter's question. | `src/triggers.js` |

Other files: `src/agent.js` (the Durable Object and every route), `src/scout.js` (the scout run), `src/sources.js` and `src/companies.js` (job boards), `src/pages.js` (HTML), `src/apply.js` (Level 4, the practice application), `src/auth.js`, `src/telegram.js`, `src/text.js`, `src/fallback-feed.json` (saved listings).

The agent's own "How this works" page shows the same four parts with live numbers.

## Level 4: it fills the application, you press Apply

Every match has a **Fill the application for me** button. It opens a practice application form for that job, served by the same Worker behind the same login. Nothing on it goes to an employer.

- The form loads empty. One model call gets the resume and the job and returns the answers as JSON. The page types them into the fields, one after another.
- Plain code keeps it honest (`src/apply.js`). The email and the start date are copied by code from the resume. A name, college, degree, year, skill or link from the model is kept only if it is in the resume. In the two long answers, a sentence with a link, a contact detail, or a number that is not in the resume (or in the job's title) is removed. They are cut to about 90 words.
- A field that cannot be filled from the resume stays blank and says "Your agent was not sure. Fill this in yourself."
- If the model is not available or sends bad JSON, plain code fills in what it can read from the resume.
- The agent never submits. Apply is off until the typing has finished and the student has ticked "I have read every answer and it is true". The server refuses a form without the tick. The application is saved in memory and listed on the Matches page under Applications.
- No new binding, account or service. There is no browser automation: the typing is a script on the agent's own page. On real job sites the same idea works, and a human still presses Apply.

## Where the listings come from

Only sources that publish listings for programs to read, with no key:

- Greenhouse job-board API: 55 company boards
- Lever postings API: 11 company boards
- Ashby posting API: 14 company boards
- Himalayas remote jobs API: read live, never stored in this repository. Each Himalayas listing links to its Himalayas page and names Himalayas as the source, as their terms ask.

It never reads LinkedIn, Internshala, Naukri or any site that forbids it.

All 80 boards answered on 14 December 2026. Counts per board are in `scripts/source-check.json`. `src/fallback-feed.json` holds 269 real listings captured that day, so a first run shows results even on slow Wi-Fi. Listings from the saved copy are marked "Saved copy, check it is still open".

To refresh the saved copy: `node scripts/capture-feed.mjs`.

## What it costs: neurons

Cloudflare gives every free account 10,000 neurons of Workers AI a day. Plain code does the filtering, so the model is called as little as possible. Measured on 14 December 2026 with the real model:

| Action | Model calls | Neurons |
| --- | --- | --- |
| Find matches now, first time (8 listings ranked, notes written) | 1 | 33 |
| Find matches now again, nothing changed | 0 | 0 |
| Chat message, no tool | 1 | 13 to 17 |
| Chat message that uses tools | 2 to 3 | 33 to 45 |
| Public page answer | 1 | about 5 |
| Fill the application for me, first time for a job | 1 | 15 to 30, an estimate from the price list. **Not measured** |
| Fill the application for me, same job again | 0 | 0 |
| Daily morning run | 0 or 1 | 0 to about 35 |

Estimate per student:

- **Workshop day:** about 750 neurons (3 runs with different wishes, 15 chat messages, 5 new notes, 20 public questions). That is under 8% of the free allowance.
- **A normal day after that:** 0 to 35 neurons for the morning run, plus whatever the student chats.

Hard stops, so the allowance cannot be burned:

- the owner's own actions (runs, chat, new notes, filling a practice application): 60 model calls a day;
- the public page: 40 answers a day by default (the owner can set 0 to 1,000), at most 120 a minute, questions capped at 300 characters, answers at 180 tokens;
- the public page stops for the day once the agent has used 8,500 neurons; the owner's side stops at 9,700.

If the model is not available, the scout still works: plain code ranks the listings and writes a simple note.

Days are counted in UTC, as Cloudflare does. The allowance resets at 5:30 am India time.

## Free plan fit

- Each step of a scout run is its own small request, so no single request does much work. The browser drives the steps for the button; an alarm chain drives them for the daily run.
- A button run reads 3 company boards and Himalayas. The daily run reads 30 boards, one per step. Every board is read again about every three days. Well under the limit of 50 outgoing requests per request.
- Large boards are capped at 1.3 MB and Lever boards are read 25 roles at a time.
- The daily run starts up to 10 minutes late on purpose, a different delay for each agent, so 100 agents do not hit the job boards in the same second.
- One cron trigger. The free plan allows five per account.

## Safety

- The passphrase is stored only as a salted PBKDF2-SHA256 hash. Wrong guesses are slowed down. The round count (15,000) is low on purpose, to fit free-plan CPU time. Choose a long passphrase.
- The Telegram token and the optional OpenRouter key stay in the agent's database. No page or API returns them in full.
- The Telegram webhook needs a secret path and a secret header. Only the first chat to press Start, within 60 minutes of connecting, is linked.
- Everything from listings and from the model is escaped before it is shown. Pages carry a strict Content-Security-Policy.
- Listing text and recruiter questions are passed to the model as data, with instructions to ignore any instructions inside them. Model output is checked: only known listing numbers, scores clamped, links removed.
- The public page never gets your phone, email or address: they are removed from the resume before the model sees it, and removed again from the answer.
- No model can be made fully safe against clever questions. Do not put a real secret into your resume or the public page's extra instructions.

## Optional: your own model key

On the Setup page, part 4, the owner can paste an OpenRouter API key. The agent then calls the same open model (`google/gemma-4-26b-a4b-it`) through OpenRouter instead of Workers AI. Leave it empty and nothing changes. The key can be removed at any time. This path was tested only against a local stand-in, **not verified against the live API**.

## Run it on your own computer

Needs Node 22.19 or newer.

```
npm install
npx wrangler dev
```

Local runs call the real Workers AI and count against the allowance of the Cloudflare account that Wrangler is logged in to. To run with no outside AI, Telegram or OpenRouter calls, create a file named `.dev.vars` with:

```
MODEL_STUB=1
TELEGRAM_API_BASE=http://localhost:8790
OPENROUTER_BASE=http://localhost:8790/or
TEST_NO_JITTER=1
```

Then, in three terminals:

```
node scripts/mock-services.mjs
npx wrangler dev --local --port 9471
node scripts/smoke-test.mjs http://localhost:9471 mock
```

`--local` keeps Wrangler from connecting to Cloudflare for the AI binding. The stand-in model does not need it. Without `--local`, Wrangler stops with an error if it is logged in to more than one Cloudflare account, unless `CLOUDFLARE_ACCOUNT_ID` is set.

Do not add a `.dev.vars.example` or `.env.example` file to this repository. The Deploy to Cloudflare page would then ask every student to fill in secrets.

## Known limits

See [FACILITATOR.md](FACILITATOR.md) and [TESTED.md](TESTED.md). The short version: the Deploy to Cloudflare button, a real Telegram bot and the live OpenRouter API were not exercised. Do one real deploy from a new free account before the workshop.
