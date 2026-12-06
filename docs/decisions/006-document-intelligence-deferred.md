# ADR-006 — Document Intelligence deferred; `formData` designed in from the start

**Decision:** Do not integrate Azure Document Intelligence (OCR / structured extraction) until there is a concrete need, such as scanned paper forms or cross-form search. `CompletionRecord.formData Json?` was included from the first schema version so structured data has a home later without a schema change.

**Revisit when:** scanned/paper-only intake becomes common, or cross-form search/filtering is requested. Free tier is 500 pages/month.
