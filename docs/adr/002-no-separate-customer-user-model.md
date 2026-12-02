# ADR-002 — No separate `CustomerUser` model

**Decision:** Customer-side users are ordinary `User` rows with a nullable `customerCompanyId`, not a second user model.

**Why:** A customer user differs from consultancy staff only by company and role, both already modelled on `User`. A separate model would duplicate auth, session and role plumbing for no structural gain.
