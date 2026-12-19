# Intervu

A private interview and communication coach for a small group of friends. Practise interviews and conversations, and get honest feedback that quotes your own words.

**Status:** phase 1 of 8 (setup, database and sign-in). See [docs/PROGRESS.md](docs/PROGRESS.md) for what works today and [docs/SPEC.md](docs/SPEC.md) for the full plan.

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Neon Postgres, Drizzle ORM, Better Auth, Groq, Vitest.

## Run it locally

You need Node.js 22 or newer.

1. Install packages: `npm install`
2. Copy `.env.example` to `.env.local` and fill in the required values. Each one has a comment saying where to get it.
3. Create the database tables: `npm run db:migrate`
4. Start the app: `npm run dev`, then open http://localhost:3000

### Google sign-in

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) and create or choose a project.
2. Complete the branding setup. Choose **External** as the audience.
3. Under **Audience**, add every friend's email as a test user, or publish the app.
4. Under **Clients**, create a client of type **Web application**.
5. Add this authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
6. Copy the client ID and secret into `.env.local`.

Only addresses in `ALLOWED_EMAILS` can sign in. Removing an address also blocks an existing account.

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
- `src/server`: server-only code (environment, database, auth)
- `src/components`, `src/lib`: shared UI and helpers
- `drizzle`: database migrations
