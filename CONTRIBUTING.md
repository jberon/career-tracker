# Contributing to Career Tracker

Thank you for helping. This project exists to make job searching calmer and clearer for neurodivergent people, and contributions of every size help, including bug reports, wording suggestions, accessibility feedback, and code.

By taking part, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to contribute

- **Report a bug.** Open an issue with what you did, what you expected, and what happened. Screenshots help.
- **Suggest an improvement.** Open an issue describing the problem it solves for a job seeker before writing a large change.
- **Share accessibility feedback.** If something is confusing, overwhelming, or hard to use with assistive technology, please tell us. You don't need to suggest a fix.
- **Improve the wording.** Clear, literal, kind copy matters as much as code here.
- **Send a pull request.** See below.

## Local setup

Follow the [Quick start](README.md#quick-start) in the README. In short:

```bash
npm install
cp .env.example .env    # set DATABASE_URL, SESSION_SECRET, OPENAI_API_KEY
set -a && source .env && set +a
npm run db:push
npm run dev
```

Before opening a pull request, make sure type checking passes:

```bash
npm run check
```

## Pull request guidelines

1. Keep each pull request focused on one change.
2. Describe what changed and why, and add before/after screenshots for UI changes.
3. Update the README or `.env.example` if you add configuration.
4. If you change the database schema in `shared/schema.ts`, note it in the pull request so others know to run `npm run db:push`.

## Project conventions

### Data and security

- All database access goes through `server/storage.ts`. It scopes every query to the signed-in user using the request context in `server/context.ts`. Do not query user tables directly from routes.
- New tables that hold user data need a `user_id` column referencing `users.id` with `onDelete: "cascade"`, and their insert schemas must omit `userId`.
- Background work (scheduled jobs, scripts) must run inside `runWithUser(userId, ...)`.
- Validate request bodies with the Zod schemas from `shared/schema.ts`.
- Never commit secrets, real personal data, or uploaded files.

### Language and design

These are the heart of the project. Please keep them in mind for any user-facing change:

- **Neutral, strengths-based language.** Say "neurodivergent job seekers". Never assume a diagnosis or describe users by deficits.
- **Plain and literal.** Short sentences, common words, no idioms or sarcasm. Explain jargon the first time it appears.
- **Calm, not hype.** Encouragement is good; exclamation-heavy or urgent copy is not. Avoid guilt, countdowns, and loss framing.
- **One primary action per screen.** Use numbered steps for multi-step flows.
- **Respect the comfort settings.** New animations must respect reduced motion. New colors must work in high-contrast mode. Number goals must be hideable when the user turns goals off.
- **Predictable layout.** Follow the existing card and page structure instead of introducing new patterns.
- Add `data-testid` attributes to interactive elements.

### AI features

- Use the shared `openai` client from `server/routes/helpers.ts`, so plain-language mode applies automatically.
- Build user context with `buildProfileContext`. Do not hardcode personal details, locations, or roles into prompts.

## Questions

Open an issue or start a discussion. There are no silly questions here.
