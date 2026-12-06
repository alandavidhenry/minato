# ADR-004 — Electronic signing: audit trail + canvas signature

**Decision:** A signed completion = `signedById` + `signedAt` + a typed declaration name matched against the account name + a canvas-drawn signature (`react-signature-canvas`) embedded as an image in the server-rendered PDF. The signature is sent once with the completion request and not stored separately, because the PDF is immutable and never regenerated.

**Why not DocuSign / Adobe Sign / Yoti:** stronger legally and tamper-evident with a certificate chain, but costs money and adds integration work. Not justified without a specific legal or customer requirement. Revisit if one emerges.
