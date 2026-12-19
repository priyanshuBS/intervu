# Progress

Read this file and [SPEC.md](SPEC.md) at the start of every session.

## Checklist

- [ ] **Phase 1: setup, git, database and auth**
  - [x] Git identity, ignore rules, spec
  - [x] Next.js, Tailwind, shadcn/ui, design tokens, light and dark mode
  - [x] Environment validation at startup
  - [x] Auth tables and first migration
  - [x] Google sign-in limited to `ALLOWED_EMAILS`
  - [x] Server-side protection for private pages
  - [ ] Verified with a real Neon database and real Google credentials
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
- **The allowlist is checked three times:** at account creation, at sign-in, and on every request.
- **Private pages call `requireUser()` themselves.** Layouts do not re-run on client-side navigation.
- **Groq models confirmed on 2026-12-19:** `openai/gpt-oss-120b` and `whisper-large-v3-turbo` are production models. Free plan, for each: 10 requests/minute and 100 requests/day. Chat: 8K tokens/minute, 200K tokens/day. Whisper: 1,800 audio seconds/hour, 7,200/day.

## Known issues

- `npm audit` reports 4 moderate findings from an old `esbuild` inside `drizzle-kit`. It affects only esbuild's own development server, which this project does not use. The suggested fix downgrades `drizzle-kit`, so it is not applied.
- Later phases: Drizzle errors can include query values. Do not let them reach logs when queries carry resume text or transcripts.
