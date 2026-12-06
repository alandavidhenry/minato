# ADR-005 — PDF generation via `@react-pdf/renderer`

**Decision:** Completion PDFs are rendered server-side with React-PDF inside the submission API route, not with a headless browser or a third-party PDF API.

**Why:** Free, no external dependency, fits the Next.js route (render → buffer → upload). Immutability comes from never rewriting a completion's blob path once written, not from anything PDF-specific.
