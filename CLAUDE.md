# CLAUDE.md

Guidance for Claude Code in this repository. **Detailed docs are in [`docs/index.md`](docs/index.md). Read only the file for the area you are changing.**

## Commands

```bash
npm run dev            # dev server
npm run build          # production build
npm run start          # production server
npm run checks         # lint + format check + type check + tests (run before every commit)
npm test               # unit + integration
npm run test:coverage  # coverage report
npm run test:e2e       # Playwright (needs Docker services, a seeded DB and the app running)
npm run test:e2e:ui    # Playwright UI mode
```

`npm run test:e2e` is not part of `checks`. Setup: `README.md`.

## Architecture

Document management platform: **Next.js 16 App Router**, **Azure** backend.

- **Neon PostgreSQL via Prisma**: all relational data. Client `src/generated/prisma/`, singleton `src/lib/prisma.ts`.
- **Azure Blob Storage**: files. **Azure Table Storage**: `activityLogs` only.
- **Better Auth** (email and password, Prisma adapter): `src/lib/auth.ts`. Session helpers `src/lib/session.ts` (server) and `src/lib/auth-client.ts` (client). Roles in `src/types/rbac.ts`: `Platform Admin` (the Minato team, shown as Owner admin), `Customer Admin` and `Customer User`. Each `CustomerCompany` is a tenant. Company routes take the company id from the session through `requireCompany()` in `src/lib/access.ts`, never from the request.
- **Azure Communication Services** email (`src/lib/email.ts`). **Gotenberg** for Word→PDF. **Azure AI Foundry** for comprehension-question suggestions.

Patterns:

- Path alias `@/*` → `src/*`.
- Tailwind v4 with semantic tokens from `src/app/globals.css`. **No hardcoded palette classes.** Radix UI primitives.
- `src/proxy.ts` is the Next.js 16 proxy (not `middleware`).
- Prisma nullable JSON: use `toJsonValue` from `src/lib/prisma-json.ts`.
- All activity is logged to `activityLogs` for auditing.
- Local dev: `USE_AZURITE=true` in `.env.local` for Storage. `DATABASE_URL` points at Neon or local PostgreSQL.
- **`GET /api/health` is liveness only. Never add DB or storage calls to it.** Each ping would keep Neon awake. See [deployment](docs/infrastructure/deployment.md).

## Code style

- **Prettier:** no semicolons, single quotes (JS/TS and JSX), no trailing commas, LF endings.
- **ESLint:** `console.log` is banned (use `console.warn` or `console.error`). Unused variables are errors. Prefix intentionally unused params with `_`. `react-hooks/rules-of-hooks` is an error.
- **Import order** (blank line between groups, alphabetised within each): Node built-ins → external → `@/` → parent `../` → sibling `./` → index → object imports → type imports.
- Husky runs pre-commit checks. Run `npm run checks` before committing.

## Workflow

- New features: use the `/feature` skill (types → tests → implementation → `npm run checks` → docs).
- **TDD:** define interface types → write tests → implement. Target >90% coverage on `src/lib/`.
- Tests: update existing tests when code changes. Write new tests for new code. Details: [testing](docs/testing/overview.md).

## Documentation

- Master index: [`docs/index.md`](docs/index.md). It says which file to read for each area.
- After a meaningful change, update only the affected file. Keep docs concise and split by topic.
- `README.md`: only for user-facing commands, setup or the testing table.
- Completed items come out of [`docs/future-considerations.md`](docs/future-considerations.md). New gaps go in.
- ADRs (`docs/decisions/`): only for a real "why X over Y" decision.

## Business context

Minato is a health and safety document management SaaS, sold by its two owners, Alan and Simon. Each customer company is a tenant, and its own Customer Admins run its users, files and risk assessments. Alan is the sole developer.

The focus is **AI-drafted risk assessments**. A company drafts one with AI from the library, then a person rates and completes it, and workers read it, tick that they have read it, answer comprehension questions and sign. Comprehension questions stay for sign-off. Other form types stay as they are.

Core model: **Templates** (reusable H&S documents, risk assessments, comprehension questions, versioning) → **Assignments** (to individuals or companies, job-role filtering, versions) → **Completions** (signed, immutable PDF with audit trail).

Open items: see [`docs/future-considerations.md`](docs/future-considerations.md). Product plan: [`docs/roadmap/`](docs/roadmap/core-gaps.md).

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
