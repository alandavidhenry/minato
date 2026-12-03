# GDPR erasure vs retention (open decision)

Prompted by: "what if a client company closes down and wants everything destroyed?"

## The conflict

GDPR Article 17(3)(b) exempts data from erasure where retention is needed "for compliance with a legal obligation". UK H&S retention (3–5 years for signed compliance records) is that kind of obligation. It usually does not lapse when a client leaves, and the record may matter more afterwards.

So a request to destroy everything on closure can be partly refused for signed documents. Everything else tied to the company can still be purged: login credentials, contact details, unsigned drafts and self-serve templates.

This "must retain" vs "may delete" split is also the basis of the open item in [future considerations](../future-considerations.md): anonymise rather than hard-delete where documents must be kept.

## What an override would need, if built

- A distinct, higher-friction action scoped to a whole `CustomerCompany`, not one record at a time.
- Gated above `ADMIN_ROLES`: a typed confirmation (company name) and a required reason, logged to `activityLogs`.
- Per record: hard-delete, or **anonymise in place** (keep the signed PDF and audit structure, strip signer name and signature). Often the right answer.
- If Azure immutability is in place, the override must first remove the Azure policy (Unlocked mode only, with elevated credentials). The app guard alone is not enough then.

## The direct conflict

Choosing **Locked** immutability makes an erasure override impossible, before natural expiry, for any company, ever. **Unlocked** keeps it possible, via an out-of-band process. See [retention and immutability](./retention-and-immutability.md).

## Undecided (needs legal input, not just engineering)

1. Locked or Unlocked immutability? This gates whether an override can exist.
2. Is there ever a valid case for destroying a signed H&S record early, or does Art 17(3)(b) always apply to compliance documents?
3. If an override is built, what sign-off is needed? Admin judgement alone, or legal counsel?
