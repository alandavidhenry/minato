# ADR-012 — UI redesign: adopt Supabase Studio's resolved token values

**Context (P21):** The UI was stock shadcn/ui "new-york" on slate. Target: Supabase Studio's visual language. Both use shadcn/ui and Tailwind v4 CSS-first tokens, so most of the work was a token swap. Supabase derives every colour in OKLCH from a few inputs (`--surface`, `--chroma`, `--hue 159`, `--contrast`, `--elevation-step`).

**Decision:** Take Supabase's resolved colour values as literals rather than porting the derivation engine.

**Why:** The engine serves a multi-brand system managing many products. This is a single-product app, so porting it would be more infrastructure than the payoff justified.

**Bundled decisions:**

- **Dark by default**, light toggleable. Dark values on `:root`, with a blocking inline script in `layout.tsx` applying the stored theme before first paint (otherwise a dark-default app flashes white).
- **Inter + Source Code Pro**, not Supabase's proprietary sans (Circular). Source Code Pro is their real mono.
- **`default` stays the emphasised/brand button.** Supabase's `default` is the quiet neutral. Adopting their naming would have silently demoted roughly 100 CTAs. Their neutral became a new `surface` variant.
- **Table headers are normal-case**, not uppercase, because uppercase reads badly against long real values.
