# Testing overview

## Stack and commands

- **Vitest**: unit and integration (`src/**/__tests__`, `src/app/api/__tests__`).
- **Playwright**: E2E in `e2e/`. Needs Docker services, a migrated and seeded DB and the app running. Not part of `npm run checks`. Setup is in `README.md` ("Testing").

```bash
npm run checks        # lint + format check + type check + tests (run before every commit)
npm test              # unit + integration
npm run test:coverage # coverage report
npm run test:e2e      # Playwright
```

**Windows:** run Vitest from `C:/Websites/minato`, with a capital drive letter. From a lowercase `c:\` path every test file fails at setup.

## Rules

- **TDD:** define interface types → write tests → implement.
- Target >90% coverage on `src/lib/`.
- Update existing tests whenever code changes. Write new tests for new code.
- Run `npm run checks` before every commit.

## E2E suite

Runs against a built, started app with a migrated and seeded DB. A local production build needs `AUTH_RATE_LIMIT=off`, or the sign-in rate limit blocks the suite. `playwright.yml` sets it in CI.

**Accounts.** `auth.setup.ts` signs in four accounts and saves each session: the owner admin (`Platform Admin`), a template reviewer (a second owner admin, `E2E_REVIEWER_*`), a Customer Admin and a Customer User. Credentials are in `e2e/credentials.ts`.

**Specs:**

- `sign-in.spec.ts`: invalid credentials, unauthenticated redirects for `/customer/**` and `/admin`.
- `admin.spec.ts`: dashboard KPIs, sidebar navigation, company list.
- `templates.spec.ts`: create a form template, publish a version, confirm the `v2` badge.
- `assignments.spec.ts`: assign a template to a company with a due date.
- `completion.spec.ts`: full customer sign-off, from fields through the comprehension question, declaration and signature to "Complete".
- `customer.spec.ts`: customer documents page and Customer Admin completions page.
- `kiosk.spec.ts`: public `/signoff/[companyId]` unauthenticated.
- `risk-assessments.spec.ts`: a Supervisor takes a risk assessment from a blank page to a signed record. The Supervisor writes and rates it but cannot complete it.
- `tenancy.spec.ts`: one company cannot reach another company's records or files, a worker cannot use admin features, a company admin adds a kiosk worker, and the owner admin opens and closes a company workspace.

`sign-in.ts` is a shared helper for signing in as a given user in the specs.

**Gaps:** upload and fill-and-return flows have no E2E coverage yet. They need Gotenberg in the E2E environment. AI drafting is not covered end to end. See [future considerations](../future-considerations.md).

CI: `.github/workflows/playwright.yml`, called from the PR and deploy workflows.
