# Auth, email and reminders

## Authentication

- Better Auth, email and password. Credentials are bcryptjs hashes on the `Account` table (providerId `credential`). Role is a `User` column, read from the session on every request (`src/lib/session.ts`).
- Config: `src/lib/auth.ts`. Session types: `src/lib/session.ts`. Roles: `src/types/rbac.ts`.
- `src/proxy.ts` is the Next.js 16 proxy (not `middleware`). It guards `/documents` and `/scan` with auth.
- Password reset: `PasswordReset` table, tokens expire after 1 hour (`src/lib/password-reset.ts`).
- Completion re-authentication (P8): `verifyPasswordById` (`src/lib/user-database.ts`) checks the signed-in user's password before `POST /api/customer/assignments/[id]/complete`. Returns 400 with `passwordError: true`. Not required on the public kiosk, since no-email workers have no password.

## Email

- Azure Communication Services Email (`@azure/communication-email`), sender `DoNotReply@<uuid>.azurecomm.net`, provisioned by Terraform (`infrastructure/modules/communication_service/`). Free tier: 100 emails/day.
- `src/lib/email.ts`:
  - `sendAssignmentNotification(recipients, title, dueDate, baseUrl)`: fire-and-forget from assignment creation. Company-wide assignments filter by `targetJobRoles`.
  - `sendReminderNotification(...)`: called by the cron. Subject is "Reminder:" or "Overdue:".
  - `sendTemplateReviewReminder`: owner review reminders (see [templates](../data/templates.md)).
  - Password reset email is sent inline in `src/app/api/auth/forgot-password/route.ts`.
- `resolveEmailRecipients(users)` (`src/lib/user-database.ts`) maps no-email workers to their line manager and dedupes by email.

## Reminders and renewals (cron)

- `GET /api/cron/reminders`, protected by `Authorization: Bearer {CRON_SECRET}`. Runs daily at 08:00 UTC via `.github/workflows/reminders.yml` (`prod` environment).
- Order: renewals first (`renewExpiringCompletions`, see [assignments and completions](../data/assignments-completions.md)), then assignment reminders, then template review reminders.
- `src/lib/reminders.ts`: `isReminderDay(dueDate, today)` fires on days -3, -1 and 0 relative to the due date, and on -7, -14, … (every 7 days before it). `getAssignmentsNeedingReminders(today)` applies job-role filtering and line-manager routing.
- `lastReminderSentAt` / `lastReviewReminderAt` make reminders stateful, so a missed run catches up.
