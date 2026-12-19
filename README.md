# Intervu

An interview and communication coach. Practise interviews and conversations, check your resume, and get strict feedback that quotes your own words.

**Status:** phase 7 of 8 (sign-in, resumes, spoken mock interviews with a full report, the ATS checker, conversation practice, progress charts and account deletion). See [docs/PROGRESS.md](docs/PROGRESS.md) for what works today and [docs/SPEC.md](docs/SPEC.md) for the full plan.

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Neon Postgres, Drizzle ORM, Better Auth, Groq, Vitest.

## Run it locally

You need Node.js 22 or newer.

1. Install packages: `npm install`
2. Copy `.env.example` to `.env.local` and fill in the required values there. Never put real values in `.env.example`, because it is committed. Each one has a comment saying where to get it.
3. Create the database tables: `npm run db:migrate`
4. Start the app: `npm run dev`, then open http://localhost:3000

### Google sign-in

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) and create or choose a project.
2. Complete the branding setup. Choose **External** as the audience.
3. Under **Audience**, publish the app so anyone can sign in. While it is in testing, only the test users you add can.
4. Under **Clients**, create a client of type **Web application**.
5. Add this authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
6. Copy the client ID and secret into `.env.local`.

### Email sign-in

Set `RESEND_API_KEY` and `EMAIL_FROM` to offer emailed sign-in codes. The address in `EMAIL_FROM` must use exactly the domain verified in Resend, including any subdomain. Without both values, only Google sign-in is shown.

### Daily limits

AI requests are limited per user and for the whole app, because the Groq free plan allows about 100 a day per model. Change `DAILY_AI_REQUESTS_PER_USER` and `DAILY_AI_REQUESTS_TOTAL` if your plan allows more.

## Commands

| Command               | What it does                                                |
| --------------------- | ----------------------------------------------------------- |
| `npm run dev`         | Start the development server                                |
| `npm run check`       | Lint, type check, test and build. Run before every push     |
| `npm test`            | Run the tests (uses an in-memory Postgres, no setup needed) |
| `npm run format`      | Format the code                                             |
| `npm run db:generate` | Create a migration after changing `src/server/db/schema.ts` |
| `npm run db:migrate`  | Apply migrations to the database in `.env.local`            |

## Layout

- `src/app`: pages and API routes. Everything in `(app)` requires sign-in.
- `src/server`: server-only code (environment, database, auth, AI, resumes, interviews, ATS checks, conversations, progress)
- `src/components`, `src/lib`: shared UI and helpers
- `drizzle`: database migrations
