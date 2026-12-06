# Testing overview

## Stack and commands

- **Vitest**: unit and integration (`src/**/__tests__`, `src/app/api/__tests__`).
- **Playwright**: E2E in `e2e/`. Needs Docker services, a migrated and seeded DB and the app running. Not part of `npm run checks`. Setup is in `README.md` ("End-to-end tests").

```bash
npm run checks        # lint + format check + type check + tests (run before every commit)
npm test              # unit + integration
npm run test:coverage # coverage report
npm run test:e2e      # Playwright
```

## Rules

- **TDD:** define interface types → write tests → implement.
- Target >90% coverage on `src/lib/`.
- Update existing tests whenever code changes. Write new tests for new code.
- Run `npm run checks` before every commit.

## E2E suite

Runs against a built, started app with a migrated and seeded DB.

- `auth.setup.ts`: signs in as seeded Tenant Admin, template reviewer (a second Tenant Admin, `E2E_REVIEWER_*`), Customer Admin and Customer User. Storage state is reused. Credentials are in `e2e/credentials.ts`.
- `sign-in.spec.ts`: invalid credentials, unauthenticated redirects for `/customer/**` and `/admin`.
- `admin.spec.ts`: dashboard KPIs, sidebar navigation, company list.
- `templates.spec.ts`: create a form template, publish a version, confirm the `v2` badge.
- `assignments.spec.ts`: assign a template to a company with a due date.
- `completion.spec.ts`: full customer sign-off, from fields through the comprehension question, declaration and signature to "Complete".
- `customer.spec.ts`: customer documents page and Customer Admin completions page.
- `kiosk.spec.ts`: public `/signoff/[companyId]` unauthenticated.

**Gaps:** upload and fill-and-return flows have no E2E coverage yet. They need Gotenberg in the E2E environment. See [future considerations](../future-considerations.md).

CI: `.github/workflows/playwright.yml`, called from the PR and deploy workflows.
