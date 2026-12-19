# Progress

Read this file and [SPEC.md](SPEC.md) at the start of every session.

## Checklist

- [ ] **Phase 1: setup, git, database and auth**
  - [x] Git identity, ignore rules, spec
  - [x] Next.js, Tailwind, shadcn/ui, design tokens, light and dark mode
  - [x] Environment validation at startup
  - [x] Auth tables and first migration
  - [x] Google and email code sign-in, open to everyone
  - [x] Server-side protection for private pages
  - [x] Landing, sign-in, privacy and terms pages
  - [x] Migration, sessions and sign-out checked against the real Neon database
  - [ ] Full Google sign-in completed by a person in a browser
- [ ] **Phase 2: resume upload and profile**
- [ ] **Phase 3: text mock interview and report**
- [ ] **Phase 4: voice input and output**
- [ ] **Phase 5: ATS checker**
- [ ] **Phase 6: conversation practice**
- [ ] **Phase 7: dashboard and progress**
- [ ] **Phase 8: pronunciation, email and deployment guide**

## Planned tables

Each is added by a migration in the phase that first uses it. All belong to a user and are deleted with the account.

| Table                                        | Purpose                                                         |
| -------------------------------------------- | --------------------------------------------------------------- |
| `user`, `session`, `account`, `verification` | Sign-in (done)                                                  |
| `resumes`                                    | Extracted text and structured profile, not the original file    |
| `usage_events`                               | Model usage per user, for daily limits                          |
| `interviews`, `interview_turns`              | Setup, questions, original and edited answers, feedback, report |
| `job_requirements`                           | Cached job requirements, so ATS scores stay stable              |
| `ats_checks`                                 | Score, failed checks and suggestions                            |
| `conversations`, `conversation_messages`     | Chat, corrections and summary                                   |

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
- **Design system.** Flat blocks of ultramarine, yellow, tomato, pink and ink (`--blue`, `--sun`, `--tomato`, `--pink`, `--ink`), the same in both themes. Headlines use the `display` class (Archivo, expanded). Speech bubbles with one square corner are the recurring shape. Text is ink on yellow, tomato and pink, and white on blue and ink.

## Before launch

- The landing page, privacy policy and terms describe the finished product. Do not publish the site until those features work, and check each claim against the code.
- Add a contact address to the privacy policy and terms.
- Resend's free plan has a daily sending limit that all sign-in emails share.
- Publish the Google app in Google Auth Platform, or only test users can sign in.
- Set a real domain, `sitemap.xml`, `robots.txt` and social sharing images.
- The Groq free plan cannot serve many people. Upgrade it or set strict limits first.

## Known issues

- `npm audit` reports 4 moderate findings from an old `esbuild` inside `drizzle-kit`. It affects only esbuild's own development server, which this project does not use. The suggested fix downgrades `drizzle-kit`, so it is not applied.
- Later phases: Drizzle errors can include query values. Do not let them reach logs when queries carry resume text or transcripts.
