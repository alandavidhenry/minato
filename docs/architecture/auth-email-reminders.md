# Auth, email and reminders

## Authentication

- Better Auth, email and password. Credentials are bcryptjs hashes on the `Account` table (providerId `credential`). Role is a `User` column, read from the session on every request (`src/lib/session.ts`).
- Config: `src/lib/auth.ts`. Session types: `src/lib/session.ts`. Roles: `src/types/rbac.ts`.
- `src/proxy.ts` is the Next.js 16 proxy (not `middleware`). It requires a session for `/documents`, `/scan`, `/customer` and `/profile`, and keeps customers out of the first two. API routes guard themselves (`src/lib/access.ts`).
- Sign-in block (`src/lib/session-guard.ts`): deactivated people and suspended companies cannot sign in. Disabling or deactivating someone, or suspending a company, ends their sessions.
- Password reset: `PasswordReset` table, tokens expire after 1 hour (`src/lib/password-reset.ts`).
- Invitations: the same token with a 7-day life, sent when a company adds someone with an email.
- Completion re-authentication (P8): `verifyPasswordById` (`src/lib/user-database.ts`) checks the signed-in user's password before `POST /api/customer/assignments/[id]/complete`. Returns 400 with `passwordError: true`. Not required on the public kiosk, since no-email workers have no password.

## Self-serve sign-up

- `/auth/signup` and `POST /api/signup`, off unless `SIGNUP_ENABLED=true` (`src/lib/sign-up.ts`). It creates a company on the `trial` plan and its Customer Admin.
- The form takes no password. A 7-day set-password link is emailed, which proves the address. An existing account gets a note instead, and the reply is the same either way.
- Limits (`src/lib/rate-limit.ts`): 5 an hour per IP, 3 a day per email, 40 a day overall. Forgot-password has the same limits, counted separately.
- The daily cron deletes sign-ups unfinished after 7 days.
- `/terms` is a draft with gaps. It and `/privacy` need review by someone qualified before sign-up is turned on.

## Email

- Azure Communication Services Email (`@azure/communication-email`), sender `DoNotReply@<uuid>.azurecomm.net`, provisioned by Terraform (`infrastructure/modules/communication_service/`). Free tier: 100 emails/day.
- `src/lib/email.ts`:
  - `sendAssignmentNotification(recipients, title, dueDate, baseUrl)`: fire-and-forget from assignment creation. Company-wide assignments filter by `targetJobRoles`.
  - `sendReminderNotification(...)`: called by the cron. Subject is "Reminder:" or "Overdue:".
  - `sendTemplateReviewReminder`: owner review reminders (see [templates](../data/templates.md)).
  - `sendUserInvitation`, `sendSignUpLink`, `sendAlreadyRegistered`: account emails.
  - Password reset email is sent inline in `src/app/api/auth/forgot-password/route.ts`.
- `resolveEmailRecipients(users)` (`src/lib/user-database.ts`) maps no-email workers to their line manager and dedupes by email.

## Reminders and renewals (cron)

- `GET /api/cron/reminders`, protected by `Authorization: Bearer {CRON_SECRET}`. `.github/workflows/reminders.yml` calls it. **Its daily schedule (08:00 UTC) is commented out**, so reminders, renewals and sign-up clean-up run only when the workflow is started by hand.
- Order: renewals first (`renewExpiringCompletions`, see [assignments and completions](../data/assignments-completions.md)), then assignment reminders, then template review reminders, then clean-up of expired rate limits and unfinished sign-ups.
- `src/lib/reminders.ts`: `isReminderDay(dueDate, today)` fires on days -3, -1 and 0 relative to the due date, and on -7, -14, … (every 7 days before it). `getAssignmentsNeedingReminders(today)` applies job-role filtering and line-manager routing.
- `lastReminderSentAt` / `lastReviewReminderAt` make reminders stateful, so a missed run catches up.
