# Progress

Read this file and [SPEC.md](SPEC.md) at the start of every session.

## Checklist

- [x] **Phase 1: setup, git, database and auth**
  - [x] Git identity, ignore rules, spec
  - [x] Next.js, Tailwind, shadcn/ui, design tokens, light and dark mode
  - [x] Environment validation at startup
  - [x] Auth tables and first migration
  - [x] Google and email code sign-in, open to everyone
  - [x] Server-side protection for private pages
  - [x] Landing, sign-in, privacy and terms pages
  - [x] Migration, sessions and sign-out checked against the real Neon database
  - [x] Full Google sign-in completed by a person in a browser
- [x] **Phase 2: resume upload and profile**
  - [x] PDF and DOCX upload with content checks, text extraction and clear errors
  - [x] Structured profile, with a retry when it could not be built during upload
  - [x] Several resumes per user, with delete
  - [x] Groq module: timeouts, retries, 429 handling, strict JSON, one retry if invalid
  - [x] Daily limits per user and for the whole app
  - [x] Checked end to end against Neon and Groq with an invented resume
  - [x] Checked by a person with a real resume
- [x] **Phase 3: text mock interview and report**
  - [x] Setup: role, resume, job description, type, difficulty, 5 or 10 questions
  - [x] One question at a time, with follow-ups after vague answers inside the question limit
  - [x] Every answer is saved at once. Refresh, continue later or end early
  - [x] Report built in saved steps that continue after a limit
  - [x] Quotes, corrections, scores and sample answers checked in code
  - [x] Checked end to end against Neon and Groq with an invented resume, including prompt injection
  - [ ] Checked by a person with real answers
- [x] **Phase 4: voice input and output**
  - [x] Questions read aloud, with the browser's voice as a backup
  - [x] Natural Groq voice checked with real audio
  - [x] Spoken answers up to 3 minutes, with a live level meter and timer
  - [x] The microphone opens by itself after the first spoken answer
  - [x] Transcript shown for checking. The original is kept when it is edited
  - [x] Words per minute and filler words calculated in code
  - [x] Typing as a backup. Blocked or missing microphone explained
  - [x] Checked end to end with a simulated microphone and computer-made speech
  - [ ] Checked by a person with a real voice, and in Safari and Firefox
- [x] **Phase 5: ATS checker**
  - [x] Score calculated in code, with the weights from the spec and unit tests
  - [x] Job requirements read once by AI and cached, so the score stays the same
  - [x] General check without a job description, rescaled to 100
  - [x] Failed checks with severity, evidence and a fix. Missing skills with a warning
  - [x] Columns found in PDF and Word files. Tables, text boxes and contact details in headers found in Word files
  - [x] Rewrite suggestions that cannot add facts
  - [x] Checked end to end with invented resumes
  - [ ] Checked with real resumes in many different designs
- [x] **Phase 6: conversation practice**
  - [x] Four topics and a custom one, by voice or text, up to 30 replies
  - [x] Short answers with one question, and at most one correction per reply, with a switch to hide them
  - [x] Summary: grammar patterns, better words, fluency, pace, filler words and 3 tips
  - [x] Replies are saved before the AI answers, so a limit or an error never loses them
  - [x] Interviews and conversations share the same voice code
  - [x] Checked end to end with text and a simulated microphone
  - [ ] Checked by a person with a real voice
- [x] **Phase 7: dashboard and progress**
  - [x] Charts for interview scores over time, each skill and ATS scores, with tooltips and a table
  - [x] Mistakes that come back, grouped across interviews and conversations
  - [x] Practice streak in the user's own time zone
  - [x] One history of all interviews, conversations and ATS checks
  - [x] Account page: delete the account and all data after typing DELETE
  - [x] Checked end to end in a browser with temporary accounts
- [x] **Phase 8: pronunciation, email and deployment guide**
  - [x] Read a text aloud and get Azure's scores for accuracy, fluency and completeness, with unclear, skipped and added words
  - [x] Indian English by default, with American and British English
  - [x] Email a finished interview, conversation or ATS report to yourself
  - [x] Robots file, sitemap and [deployment guide](DEPLOYMENT.md)
  - [x] Checked end to end in a browser, with local stand-ins for Azure and Resend
  - [ ] Check with a real Azure key: none was available on 2026-12-20

## Planned tables

Each is added by a migration in the phase that first uses it. All belong to a user and are deleted with the account, except `job_requirements`, which is shared and holds no user data.

| Table                                        | Purpose                                                                |
| -------------------------------------------- | ---------------------------------------------------------------------- |
| `user`, `session`, `account`, `verification` | Sign-in (done)                                                         |
| `resumes`                                    | Extracted text and structured profile, not the original file (done)    |
| `usage_events`                               | Model usage per user, for daily limits (done)                          |
| `interviews`, `interview_turns`              | Setup, questions, original and edited answers, feedback, report (done) |
| `job_requirements`                           | Cached job requirements, so ATS scores stay stable (done)              |
| `ats_checks`                                 | Score, failed checks and suggestions (done)                            |
| `pronunciation_checks`                       | Text, accent and scores. No audio (done)                               |
| `conversations`, `conversation_turns`        | Topic, messages, replies, corrections and summary (done)               |

## Decisions

- **Neon HTTP driver.** It suits serverless functions. It has no interactive transactions, so use `db.batch()` for writes that must succeed together.
- **Stable Drizzle (0.45).** The website documents the 1.0 release candidate, so some examples there do not apply.
- **Cache Components are off.** Almost every page is private and per-user, so there is little to cache.
- **Google tokens are not stored.** The app only needs Google to prove identity.
- **Public product (changed on 2026-12-20).** The first spec was invite-only. Sign-up is now open, and usage limits protect the quota.
- **The public site is static.** It loads without the database. Only `/sign-in` checks for a session.
- **Private pages call `requireUser()` themselves.** Layouts do not re-run on client-side navigation.
- **Groq models confirmed on 2026-12-19:** `openai/gpt-oss-120b` and `whisper-large-v3-turbo` are production models. Free plan, for each: 10 requests/minute and 100 requests/day. Chat: 8K tokens/minute, 200K tokens/day. Whisper: 1,800 audio seconds/hour, 7,200/day.

- **Email codes, not passwords or links.** There is no password to store or reset, and a code works when the email is opened on another device. Codes are hashed, last 10 minutes and allow 5 attempts.
- **Sign-in limits are stored in the database,** because memory is not shared between serverless instances. Per IP address: 5 emails and 15 code checks in 10 minutes.
- **Design system.** Flat blocks of ultramarine, yellow, tomato, mint and ink (`--blue`, `--sun`, `--tomato`, `--mint`, `--ink`), the same in both themes. Headlines use the `display` class (Archivo, expanded). Speech bubbles with one square corner are the recurring shape. Text is ink on yellow, tomato and mint, and white on blue and ink.

- **All Groq calls go through `getAi()`** in `src/server/ai`. User content is sent as JSON in the user message, never inside the instructions.
- **Limits count the last 24 hours,** not a calendar day: 40 requests per user and 95 for the app by default. A request is recorded before it is sent, so parallel requests cannot pass the limit, and given back if Groq never processed it.
- **The profile is checked against the resume text in code.** Skills, jobs, projects, schools and certificates that do not appear in the text are dropped.
- **Resume text is capped at 18,000 characters,** so one request fits in Groq's free limit of 8K tokens per minute.
- **Wrap queries that carry user content in `hideQueryValues()`,** because Drizzle puts query values in its error messages.

- **Questions are planned in one request** when the interview starts. Each follow-up takes the place of the last planned question. At most 40% are follow-ups. If a follow-up request fails, the next planned question is asked.
- **The model never decides a final number.** It scores each answer from 0 to 10 per skill. Code limits the scores, caps answers under 10 words at 3 and calculates the totals with fixed weights.
- **Feedback is verified in `check-feedback.ts`.** Quotes must appear in the answer. Whether a correction is grammar or punctuation is decided in code.
- **Sample answers cannot invent.** They are written in a separate request, because the model broke the rule when it also had to score. Each sentence must quote a fact from the resume or answer or contain a [blank], and is removed if it adds unknown names or more than a few new words.
- **Wrong statements are handled separately (`factErrors`).** Each needs an exact quote and the correct fact. They cannot count as strengths, and the sample answer uses the correction instead. Compared on 2026-12-20 with the same five technical questions: correct answers scored 77, confident wrong answers 36, with no false alarms on the correct ones.
- **The ATS score uses no AI.** The model only lists the skills a job asks for. Code drops any skill that is not in the job description, then searches the resume for whole words and known spellings (`match-skills.ts`).
- **Job requirements are cached by a hash of the text.** Spacing does not matter. Two people with the same job description get the same list.
- **Layout is recorded at upload,** because the file is not kept. Resumes from before phase 5 have no layout, so those checks are left out and the result page says so.
- **One guard for AI-written text** (`src/server/ai/grounding.ts`), used for sample answers and resume rewrites.
- **One AI request per conversation reply.** It returns the answer and the correction together, because the free plan allows about 100 chat requests a day. First messages are fixed texts.
- **A wrong correction is worse than a missed one.** The prompt says so, and code drops corrections that are not in the user's words, only change punctuation, or finish a cut-off sentence. On 2026-12-20 the smaller `gpt-oss-20b` left 7 of 7 correct sentences alone and fixed 4 of 4 wrong ones.
- **Spoken conversation replies are sent at once,** without a check like in interviews, so that talking feels natural.
- **Pronunciation is scored by Azure only,** from a recording of a known text. Transcripts from Whisper are never used for it. Microsoft documents two shapes for the answer, so `azure.ts` reads both.
- **The browser converts recordings to 16 kHz WAV** (`wav.ts`), because Azure's REST API does not accept WebM. Recordings stop at 28 seconds, because Azure scores at most 30.
- **Pronunciation is hidden without an Azure key.** Earlier results stay readable in the history.
- **Reports are emailed only to the address of the account,** at most 5 per user and 40 in total a day, so that sign-in codes still fit in Resend's free 100.
- **The whole product was tested by hand-off on 2026-12-23** in a headless browser against localhost, with the real AI and temporary users that were deleted afterwards. The test script was removed again at the owner's request; there is no test-only API, because on a public site that would be a way in without signing in.
- **Found by that run and fixed on 2026-12-23:** reports failed when the AI left out `kind` next to the new `type` (the code now decides `kind`); follow-up questions repeated the question (new rule, plus a code check); a cut-off recording or the past continuous ("was taking") was "corrected" (code checks); pressing "Start speaking" in the first half second hid the recording; the development server printed answers and job descriptions in the terminal (`logging.serverFunctions` is off).
- **"Read aloud" is its own choice** (2026-12-23), separate from answering by voice or text, in interviews and conversations, and remembered in the browser. Before, choosing to type also silenced every later question.
- **Interviews look like a video call** (asked for on 2026-12-23). The interviewer is a free 3D person whose lips move with the voice, next to the user's own camera. One of two interviewers, Daniel or Hannah, is chosen from the interview's id, so it stays the same on every reload, and the Groq voice matches (`daniel` or `hannah`). The camera is asked for each time, shown only in the browser and never recorded or sent; `Permissions-Policy` allows `camera=(self)`. If the 3D view cannot load within 20 seconds, a plain tile with the first letter of the name is shown and the interview carries on.
- **The interview runs like a real call** (asked for on 2026-12-24). A "Join the interview" click starts it, which also lets the browser play sound and asks for the microphone up front. Then the interviewer asks, the microphone opens by itself, and the answer ends after 3 seconds of quiet that follow at least 0.8 seconds of speech (`silence.ts`, which learns the room's noise level), or with "Done". The transcript is sent straight away, without a check step, and the next question follows. The question is shown as a caption, and everything fits on one screen. Typing is still there.
- **The office behind the interviewer** (`office-v1.webp`, 16 KB) is a blurred room rendered for Intervu in Blender, so there are no rights to clear.
- **How the 3D interviewers were made.** MakeHuman bodies, clothes, hair, eyes and skins (CC0), built in Blender with the MPFB add-on, with the TalkingHead rig and weights (CC0) and the visemes and ARKit face shapes from MPFB (CC0). The models were compressed with `gltf-transform` (meshopt and WebP) to 2 to 3 MB each, with 2048-pixel textures and the young-adult skins, which are smoother than the middle-aged ones and live in `public/interviewers/`; a new version gets a new file name, because they are cached for a year. The library that plays them is `@met4citizen/talkinghead` (MIT) on three.js (MIT). Its own example avatars are not used, because most of them may not be used commercially. Groq's voice returns no word times, so `lip-timing.ts` estimates them from the length of each word and the pauses at punctuation.
- **Charts need no library.** Positions are percentages in plain HTML and SVG (`score-chart.tsx`), so they render on the server and fit every width.
- **Each correction has a type** (`MISTAKE_TYPES`), chosen by the AI in the same request. Only types seen at least twice are shown. Corrections from before phase 7 have no type and are not grouped.
- **The streak uses `answered_at`.** Opening a session does not count as practice. Deleting a session also removes its practice days.
- **Deleting an account is one delete.** Foreign keys remove the rest, and a test checks every table that has a user id.
- **Groq error `json_validate_failed` (status 400)** means the model broke the schema, so the request is repeated once.
- **A 5-question interview uses about 8 chat requests,** so the free plan allows roughly 11 a day for the whole app.

- **Voice is the default** (asked for on 2026-12-20). Typing is only the backup.
- **The interviewer's voice is Groq's Orpheus model,** limited to 200 characters per request, so longer questions are split and joined. The audio is cached by the browser, so hearing a question again is free. If Groq fails or a limit is reached, the browser's best voice takes over. The free plan allows 100 requests and, according to Groq's limits page, 3,600 tokens a day. One character costs about one token, so that is roughly 35 questions a day for the whole app.
- **Recordings are never stored.** They go from the request straight to Whisper. If that fails, the browser keeps the recording so the user can try again without repeating the answer.
- **Whisper gets a style prompt** with hesitations, or it would remove filler words, and names from the resume as spelling hints. It can still miss some, and the report says so.
- **Speaking time runs from the first to the last word,** so thinking before answering does not lower the pace.
- **An answer counts as spoken only if the server has a transcript for it.** Spoken answers get no punctuation feedback.

## Before launch

- The landing page, privacy policy and terms describe the finished product. Do not publish the site until those features work, and check each claim against the code.
- Add a contact address to the privacy policy and terms.
- Resend's free plan has a daily sending limit that all sign-in emails share.
- Publish the Google app in Google Auth Platform, or only test users can sign in.
- Set a real domain, `sitemap.xml`, `robots.txt` and social sharing images.
- The Groq free plan cannot serve many people. Upgrade it or set strict limits first.

## Known issues

- `npm audit` reports 4 moderate findings from an old `esbuild` inside `drizzle-kit`. It affects only esbuild's own development server, which this project does not use. The suggested fix downgrades `drizzle-kit`, so it is not applied.
- Text inside Word headers, footers and text boxes is not read. The ATS check warns about it.
- Tables and text boxes cannot be recognised in PDFs. Section headings and action verbs are recognised in English only.
