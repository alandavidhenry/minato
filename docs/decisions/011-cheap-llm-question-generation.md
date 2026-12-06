# ADR-011 — Cheap general-purpose LLM for comprehension-question generation

**Decision:** Suggested comprehension questions (Simon reviews and edits before anything is saved, never auto-published) are generated via Azure AI Foundry using a cheap, general-purpose "nano"-class GPT deployment (pay-per-token), not a small-language-model family such as Phi. `version_upgrade_option = "NoAutoUpgrade"` is set deliberately.

**Why:** Generation runs on demand, so the cost difference is negligible. Reliable structured JSON output matters more. `NoAutoUpgrade` stops a model retirement silently changing quality or cost. Check the deployed model's retirement date on its Foundry catalog card periodically.
