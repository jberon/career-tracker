# Career Tracker

**A calm, structured job search companion built for neurodivergent job seekers.**

Career Tracker turns a long, open-ended job search into one clear next step at a time. It keeps your applications, follow-ups, outreach, and practice projects in one predictable place, and uses AI to help with the parts that take the most energy: cover letters, recruiter messages, and interview prep.

**Try it:** [the live app](https://career-assist.replit.app). Create an account to get started.

![Walkthrough of the live app: three setup steps (welcome, daily goals and comfort settings), Today's Game Plan, and a gentle reminder to check email for replies](docs/images/walkthrough.gif)

<sub>A 17-second walkthrough of the live app, captured screen by screen.</sub>

---

## Contents

- [Who it's for](#whos-it-for)
- [Design principles](#design-principles)
- [Feature tour](#feature-tour)
- [How this was built](#how-this-was-built)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Architecture](#architecture)
- [Accessibility](#accessibility)
- [Contributing](#contributing)
- [License](#license)

## Who it's for

Job searching asks for a lot of executive function: tracking dozens of applications, remembering to follow up, writing many slightly different messages, and staying motivated when replies are slow. Career Tracker is built for people who prefer structure, clarity, and predictability while they do that work, including autistic people, people with ADHD, and anyone else who finds a typical job search overwhelming.

It does not ask about or assume any diagnosis. Everyone gets the same tools and can adjust them to fit how they work.

## Design principles

- **Calm by default.** Soft colors, generous spacing, minimal motion, and no flashing alerts or countdowns.
- **One focus at a time.** Each page has one clear primary action. Multi-step tasks use numbered steps.
- **Plain language.** Short sentences and literal wording. An optional plain-language mode makes every AI response follow the same rule.
- **Predictable.** The same layout and structure on every page and every week, so nothing moves unexpectedly.
- **Effort over outcomes.** Progress tracking rewards showing up and doing the work, not only results you can't control. A low week is a fresh start, not a failing grade.
- **You set the pace.** Daily goals are adjustable, and number goals can be turned off completely.
- **No assumed diagnosis.** Language is neutral and strengths-based.

## Feature tour

| | |
|---|---|
| ![Sign in](docs/screenshots/sign-in.png) | ![Job pipeline](docs/screenshots/job-pipeline.png) |
| **Accounts and onboarding.** Sign up with email and password, then a short six-step setup collects your name, target role, locations, skills, resume, goals, and comfort settings. | **Job pipeline.** A kanban board (To Apply, Applied, Interview, Offer, Rejected). Paste a LinkedIn, Indeed, or other job link and AI fills in the details. Moving a job to Applied schedules 7- and 14-day follow-ups automatically. |
| ![Weekly HQ](docs/screenshots/weekly-hq.png) | ![Settings](docs/screenshots/settings.png) |
| **Weekly HQ.** Weekly progress, pipeline overview, an AI weekly plan, and an effort-based weekly scorecard you can export as a PDF. | **Settings.** Your profile and resume (the AI uses these for personalized writing), daily targets, email opt-in, and comfort settings. |

More of what's inside:

- **Today's Game Plan:** a daily greeting, today's focus (applications, outreach, project time), due follow-ups, and streaks.
- **Cover letters:** tailored to the job description and your own resume.
- **Outreach:** AI-suggested recruiters, communities, companies, and meetups for your location and target role, with ready-to-edit connection messages.
- **Reply helper:** paste a LinkedIn conversation and get a suggested reply.
- **Interview prep:** practice questions and notes per job.
- **Project backlog:** AI-generated portfolio project ideas with difficulty and time estimates.
- **Certifications, wins, hiring tips, important files,** and an AI coach chat.
- **Opt-in emails:** a daily check-in and a weekly recap, sent only to your own account email and off by default.

## How this was built

I'm an AI product leader, not a software engineer. I decided who Career Tracker is for and how it should feel to use, and AI coding agents wrote the code on Replit. Claude helped prepare the repository for publishing.

- **The product calls.** The [design principles](#design-principles) are the brief in short: calm by default, one focus at a time, plain language, and progress that rewards effort, not only results.
- **The checks.** Twelve tests cover the weekly scorecard: partial progress earns partial credit, bonuses are capped and every grade band is checked. One test makes sure the encouragement never uses an exclamation point, because calm is a rule here, not a style.

## Tech stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix), TanStack Query, Wouter
- **Backend:** Node.js, Express, Drizzle ORM, PostgreSQL
- **Auth:** email and password (scrypt hashing), `express-session` stored in PostgreSQL
- **AI:** OpenAI API
- **Email (optional):** Resend
- **PDFs:** pdfkit (scorecards), pdf-parse (resume import)

## Quick start

### Prerequisites

- Node.js 20 or newer
- PostgreSQL 14 or newer
- An OpenAI API key

### 1. Clone and install

```bash
git clone https://github.com/<your-account>/<this-repo>.git
cd <this-repo>
npm install
```

### 2. Create a database

```bash
createdb career_tracker
```

Any PostgreSQL instance works, including hosted ones such as Neon, Supabase, or Railway.

### 3. Set environment variables

```bash
cp .env.example .env
```

Edit `.env` and set at least `DATABASE_URL`, `SESSION_SECRET`, and `OPENAI_API_KEY`. Then load it into your shell:

```bash
set -a && source .env && set +a
```

### 4. Create the tables

```bash
npm run db:push
```

### 5. Run it

```bash
npm run dev
```

Open http://localhost:5000, create an account, and follow the setup steps.

### Production build

```bash
npm run build
NODE_ENV=production npm start
```

The production server serves the API and the built frontend from one port. Sessions use secure cookies in production, so serve it over HTTPS.

### Running on Replit

The project runs on Replit without extra setup: Replit provides PostgreSQL and OpenAI access through AI Integrations (`AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL`), so you only need to add `SESSION_SECRET`.

## Configuration

| Variable | Required | What it does |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string. |
| `SESSION_SECRET` | Yes | Signs session cookies. Use a long random string. The server will not start without it. |
| `OPENAI_API_KEY` | Yes | Powers all AI features. `AI_INTEGRATIONS_OPENAI_API_KEY` is used instead when present (Replit). |
| `OPENAI_BASE_URL` | No | Use a different OpenAI-compatible endpoint. |
| `PORT` | No | Server port. Defaults to `5000`. |
| `RESEND_API_KEY` | No | Enables the opt-in daily check-in and weekly recap emails, and the "Send Test Email" button. Without it, emails are skipped. |
| `CRON_SECRET` | No | Lets an external scheduler call `/api/cron/accountability-check` and `/api/cron/weekly-recap` with `?secret=<CRON_SECRET>` in the URL. Without it, those endpoints reject every request. |
| `JOOBLE_API_KEY` | No | Enables the job discovery feed from [Jooble](https://jooble.org/api/about). |

### Optional services

- **OpenAI.** Create a key at [platform.openai.com](https://platform.openai.com/api-keys). AI features fail with a clear error if no key is set; the rest of the app still works.
- **Resend.** Create a key at [resend.com](https://resend.com). Emails are sent from Resend's shared `onboarding@resend.dev` address; to send from your own domain, verify it in Resend and change the `from` address in `server/scheduler.ts` and `server/routes/weekly-email.ts`. Each user must turn on emails in Settings before anything is sent.
- **Jooble.** Request a free API key from Jooble. Without it, the discovery feed shows a "not configured" message.
- **Twilio.** The settings schema has fields for phone numbers and SMS alerts, but SMS sending is not wired up yet. Contributions welcome.

The app also runs a small in-process scheduler (`node-cron`) that sends opted-in users a daily check-in at 5 PM Eastern on weekdays. The weekly recap is sent through `/api/cron/weekly-recap`, so point an external scheduler at it once a week. If you run several server instances, trigger the daily check-in from the cron endpoint as well.

## Architecture

```
client/src/
  App.tsx              Auth gate -> onboarding -> app; applies comfort settings
  hooks/use-auth.ts    Current user, sign in, sign up, sign out
  pages/               One file per screen (auth, onboarding, game-plan, job-board, ...)
  components/          Shared UI (sidebar, job cards, dialogs, coach chat, shadcn/ui)
  index.css            Theme tokens plus reduced-motion and high-contrast overrides

server/
  index.ts             Express bootstrap
  auth.ts              Sessions, password hashing, auth routes, sign-in requirement
  context.ts           Per-request user context (AsyncLocalStorage)
  storage.ts           All database access, scoped to the current user
  scheduler.ts         Opt-in daily and weekly emails
  scorecard.ts         Weekly scorecard scoring and PDF generation
  routes/              One module per feature area

shared/
  schema.ts            Drizzle tables and Zod validation schemas (shared by client and server)
```

### How user data stays separate

- Every `/api` route requires a signed-in session, except `/api/auth/*` and the secret-protected `/api/cron/*` routes.
- The auth middleware runs each request inside that user's context using Node's `AsyncLocalStorage`. The storage layer reads the user id from that context and adds it to every query and insert, so route handlers never pass user ids around and cannot forget to filter.
- Update payloads have `id` and `userId` removed before they reach the database, so a request cannot move a record into another account.
- Uploaded resumes and generated scorecards include the owner's id in the file name, and the `/uploads` route only serves files that belong to the signed-in user.
- Background jobs (emails, cron) loop over users and run each user's work inside that user's context.

### Plain-language mode

When a user turns on plain language, the shared OpenAI client in `server/routes/helpers.ts` adds a plain-language instruction to every AI request made for that user. Individual features don't need to handle it.

## Accessibility

Accessibility is a core goal of this project, not an add-on. Current support:

- **Reduced motion:** turns off animations and transitions. It is on automatically when your system asks for reduced motion, and can be turned on in Settings.
- **High-contrast theme:** stronger text and border contrast, in light and dark mode.
- **Plain-language AI output:** shorter, literal AI responses with no idioms or hype.
- **Adjustable or no daily goals:** set your own targets or hide number goals completely.
- **Light and dark mode.**
- **Keyboard and screen reader support** through Radix UI primitives (labelled controls, focus management in dialogs and menus).

We aim for WCAG 2.2 AA. If something is hard to use, confusing, or overwhelming, please [open an issue](../../issues). Reports from people who use assistive technology or who are neurodivergent are especially valuable.

## Contributing

Contributions are welcome, from bug reports and copy suggestions to new features. Please read [CONTRIBUTING.md](CONTRIBUTING.md) to get set up, and follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE)
