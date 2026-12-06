# ADR-014 — Better Auth instead of NextAuth v4

**Context:** NextAuth v4 only gets maintenance fixes, and Auth.js v5 has stayed in beta. Minato needs email and password sign-in, server-side sessions, and admin-controlled roles. It does not need OAuth or self sign-up. Kigumi, the sibling project, already runs Better Auth (ADR 0002 in that repo).

**Decision:** Better Auth 1.7 with the Prisma adapter, email and password only. Sign-up is disabled, because admins and the register route create accounts.

- Credentials are bcrypt hashes on `Account` (`providerId` `credential`, `accountId` = user id). The hashes are the same as before, so existing logins keep working.
- Sessions live in `Session` and are read from the database on every request. Role changes apply at once. The JWT refresh from NextAuth is gone.
- `src/lib/session.ts` exposes `getServerSession()` in the old `{ user: { roles } }` shape. `src/lib/auth-client.ts` does the same for client components.
- Authorisation stays in our code: role-to-permission maps in `src/types/rbac.ts`.

**Why:** Maintained, with a Prisma adapter and a DB-backed session model. Consistent with Kigumi, so the two projects share patterns.

**Consequences:** `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` replace the NextAuth variables. Password reset still uses Minato's own `PasswordReset` flow, not Better Auth's.
