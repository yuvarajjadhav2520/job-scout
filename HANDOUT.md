# Build your own Job Scout agent

In 90 minutes you will have your own AI agent. It finds internships and jobs for you. It runs in your own free Cloudflare account.

You write no code. Every step is a click or a paste.

**Your agent never sends email and never applies for a job. It finds and drafts. You decide and send.**

You need: a laptop, your Gmail, your GitHub account, a free Cloudflare account, Telegram on your phone, and your resume.

Words you will see:

- **Agent**: a program that uses AI to act.
- **Deploy**: put your copy on the internet.
- **Token**: a password for a bot.
- **Passphrase**: a long password made of words.

---

## Part A. Get your agent live (15 minutes)

1. Open this link on your laptop:

   ```
   https://deploy.workers.cloudflare.com/?url=https://github.com/farooqchisty-hub/job-scout
   ```

2. Log in to Cloudflare. If you have no account, click **Sign up** and use your Gmail. No card is needed.
3. If Cloudflare asks you to confirm your email, open Gmail and click the link in the email.
4. You are on a page called **Set up your application**. Under **Git account**, click **New GitHub connection** and log in to GitHub.
5. GitHub shows two screens. Click the green **Authorize** button, then leave **All repositories** selected and click the green **Install & Authorize** button. If GitHub asks you to confirm access, type the code or password it asks for.
6. Back on Cloudflare you should see **Set up your application** with your GitHub name under **Git account**. If you see a page called **Select a repository** instead, that is the wrong page: go back to your first Cloudflare tab, or open the link from step 1 again. Leave every name as it is.
7. Click the blue **Deploy** button at the bottom right.
8. Wait about two minutes. Do not close the tab.
9. When it says the deploy worked, click the link that ends in `workers.dev`. This is your agent's address.
10. Save that address. Paste it into your phone notes.

## Part B. Claim it (2 minutes)

11. The page says **Claim your agent**. Type a passphrase of four words. Example of the style (do not use this one):

    ```
    mango river laptop seven
    ```

12. Type it again in the second box.
13. Write the passphrase down on paper. There is no "forgot passphrase" link.
14. Click **Claim this agent**.

## Part C. Tell it about you (8 minutes)

15. Click **Setup** at the top.
16. Open your resume. Select all the text and copy it (Ctrl+A, then Ctrl+C).
17. Paste it into the box **Your resume, as plain text**.
18. Choose **Internship**, **Full-time job** or **Both**.
19. In **Roles you want**, paste this and change it to suit you:

    ```
    software engineer, backend, sde intern
    ```

20. In **Cities**, paste this and change it to suit you:

    ```
    Bengaluru, Pune, Hyderabad
    ```

21. Leave **Remote roles are fine too** ticked.
22. In **Skills to favour**, paste this and change it to suit you:

    ```
    Python, Java, SQL, React
    ```

23. Click **Save**.

Other examples you can paste into **Roles you want**:

```
data analyst, data science intern, machine learning
```

```
frontend, web developer, UI engineer
```

```
product design, UX, graphic design
```

## Part D. Find matches (5 minutes)

24. Click **Matches** at the top.
25. Click **Find matches now**.
26. Wait for the bar to finish. It takes about 20 seconds.
27. Read your matches. Each one shows the role, the company, the place, why it fits, and a short note written for you.
28. Click the blue button on a match to open the real listing.
29. Click **Find matches now** again later. Each click reads three more companies.

## Level 1. Daily matches on Telegram (15 minutes)

Your own bot will message you every morning at 8:00 am.

Tip: open `web.telegram.org` on your laptop. Then you can copy and paste easily.

30. In Telegram, search for:

    ```
    @BotFather
    ```

31. Open the one with the blue tick. Press **Start**.
32. Send this:

    ```
    /newbot
    ```

33. It asks for a name. Send this:

    ```
    My Job Scout
    ```

34. It asks for a username. It must end in `bot` and nobody else may have it. Send something like this, with your own name and a number:

    ```
    asha_scout_4821_bot
    ```

35. BotFather replies with a long token. It looks like `123456789:AAH...`. Copy the whole token.
36. On your agent, click **Setup**. Go to **2. Level 1: daily matches on Telegram**.
37. Paste the token into **Bot token from @BotFather**.
38. Click **Connect my bot**.
39. The page shows a link to your bot. Click it.
40. In Telegram, press **Start** in your new bot.
41. Your bot replies "Linked". The Setup page turns green by itself.
42. Click **Send my best three now**.
43. Look at Telegram. Your matches are there.

Things you can send to your bot:

```
/today
```

```
/stop
```

```
/resume
```

Never share your bot token. It is the password for your bot.

## Level 2. Draft a note and send it yourself (10 minutes)

44. Click **Matches**.
45. On a match you like, click **Open draft**.
46. Read the note. Change it so it sounds like you. Check every fact.
47. Click **Copy** to copy the note. Paste it into the company's apply form.
48. Or click **Open in my mail app**. A new email opens with the note in it. You add the address and you press send.
49. Want a different note? Click **Write a new note with AI**.

The agent never sends the email. The agent never presses Apply on a company's form. That is your job, on purpose.

## Level 3. A public page for recruiters (10 minutes)

A recruiter can ask your agent questions. It answers only from your resume. It never shows your phone number, email or address.

50. Click **Setup**. Go to **3. Level 3: a public page for recruiters**.
51. Tick **Switch my public page on**.
52. Type your name in **Your name, as shown on the page**.
53. Optional. Paste this into **Extra instructions** and change it:

    ```
    I can start an internship from May 2027. I prefer backend roles. I am open to moving to another city.
    ```

54. Click **Save public page settings**.
55. Click **Copy link**.
56. Send the link to a friend. Ask them to try it.
57. Open **Setup** again. Under **Recent questions** you can see what people asked.

A line to put on your resume (use your own address):

```
Ask my AI agent about me: https://job-scout.YOUR-NAME.workers.dev/ask
```

To switch the page off, untick the box and click **Save public page settings**.

## Talk to your agent (10 minutes)

On the **Matches** page, scroll down to **Talk to your agent**. Paste any of these. Press **Send**.

```
Only show me backend roles in Bengaluru
```

```
Why did you rank the first one first?
```

```
Show me remote internships
```

```
I also know SQL and Docker. Favour those.
```

```
Draft a shorter, friendlier note for the first match
```

```
Which of my projects should I talk about for the top match?
```

```
Show me data analyst roles in Pune or Hyderabad
```

```
I want full-time roles as well as internships
```

```
What skill am I missing for the top three matches?
```

```
Find roles at companies that work on AI
```

Some of these change your wishes. Open **Setup** to see what changed.

Click **How this works** at the top. It shows the four parts of every agent: model, tools, memory, trigger.

## Level 4. It fills the application, you press Apply (optional, 8 minutes)

Do this level if you finish early. Your agent fills in a job application form while you watch. You read it. You press Apply.

This is a practice form. It lives inside your own agent. Nothing goes to a company.

58. Click **Matches**.
59. On a match you like, click **Fill the application for me**.
60. A practice application form opens. The job is named at the top. The form is empty.
61. Watch. Your agent types the answers, one field after another. The line at the top says what it is filling.
62. Wait until the line turns green and says **Your agent has finished**.
63. Read every answer. Change anything that is wrong or does not sound like you.
64. A field may say **Your agent was not sure. Fill this in yourself.** Your resume did not have that fact, so your agent left it blank. Type it yourself.
65. Tick **I have read every answer and it is true**.
66. Click **Apply**.
67. The page says **Practice application sent. Nothing went to an employer.**
68. Click **Back to matches**. Scroll down to **Applications**. Your practice application is listed there.

The **Apply** button stays off until your agent has finished and you have ticked the box. Your agent cannot press it.

Want different answers? Click **Ask my agent to fill it again**.

Your Telegram message has the same link under each match: **Fill the practice application**.

On real job sites the same idea works. An agent can fill the form. A human still reads it and presses Apply.

To apply for real, click **Open the real listing** on the last page. Use your answers on the company's own form.

---

## If it breaks

**1. The Cloudflare deploy page shows an error or never finishes.**
Click **Retry**. If it still fails, check Gmail for a Cloudflare email and click the link to confirm your address. Then open the link from step 1 again. If the page will not load at all, switch to your phone hotspot.

**2. "Find matches now" shows an error or very few matches.**
Click it again. Your saved matches stay on the page. Then open **Setup**, add more roles and cities, tick **Remote roles are fine too**, and click **Save**. Try again.

**3. Telegram says the token is wrong, or the bot does not answer.**
Copy the whole token again from BotFather: numbers, the colon, and all the letters. Paste it and click **Connect my bot**. Then open your own new bot, not BotFather, and press **Start**. If it still fails, click **Disconnect the bot** and do steps 36 to 40 again.

**4. It says the AI limit for today is reached.**
Your free AI allowance for today is used up. Matches still work, with simpler notes written by plain code. The allowance comes back at 5:30 am India time.

**5. You forgot your passphrase.**
There is no reset. Open the link from step 1 again. Change the project name to `job-scout-2` and deploy. You get a new, empty agent at a new address. Do Parts B and C again.

**6. The practice form stays empty, or many fields say "Your agent was not sure".**
Click **Ask my agent to fill it again**. If the AI limit for today is reached, plain code still fills in what it finds in your resume. Your agent only uses facts from your resume, so add the missing fact to your resume in **Setup**, or type the answer yourself.

---

## Optional: use your own model key

If you have an OpenRouter key, your agent can use it in place of the free allowance.

1. Click **Setup**. Go to **4. Optional: use my own model key**.
2. Paste the key into **OpenRouter API key**. It starts with `sk-or-`.
3. Leave **Model id** as it is.
4. Click **Save key**.
5. The box turns green and says your agent is using OpenRouter.

The key is stored inside your agent. It is never shown again. To go back to the free allowance, click **Remove key**.
