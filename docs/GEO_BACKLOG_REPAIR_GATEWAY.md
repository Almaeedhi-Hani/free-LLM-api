# GEO backlog repair — shared provider gateway

The existing signed three-hour Render review tick continues to check at most 12 drafts and prepares at most four source-backed repair slots. It now uses the existing direct GEO provider gateway and repository-owned OpenCode skills (evidence-verification, content-strategy, saudi-investment-expert). At most two model requests are allowed across the entire repair batch, with a bounded prompt and fallback between approved Groq, Gemini and zero-cost OpenRouter. Model output is only a proposal; exact current source proof, content language, feedback, versioned persistence, independent publication and existing daily publication policy remain unchanged.

## Server configuration

GitHub Actions secrets are **not** automatically injected into Render. Configure existing free-only accounts in the existing Render service's Environment settings, never in Git or chat:

- `GROQ_API_KEY`, plus `GEO_REPAIR_GROQ_FREE_ONLY=true` only after confirming this is the approved hard free-only account represented by the existing provider usage ledger.
- `GEMINI_API_KEY`, plus `GEO_REPAIR_GEMINI_FREE_ONLY=true` under the same conditions.
- `OPENROUTER_API_KEY` is optional; its existing API account/quota checks, explicit zero-price model selection and zero actual cost check apply before accepting any proposal.
- `GEO_API_KEY` is the existing internal usage-observer credential. Strict daily quota preflight must independently verify that at least the existing 20% reserve remains; unknown daily quota stays blocked. The same known free account must back the relevant observation history; do not reuse another account's quota records.

No provider is provisioned or switched to a paid plan. No NVIDIA development trial or paid-model fallback is used. If no approved credential is present, the worker reports that fact and preserves unattempted drafts. If an account confirmation or verified daily budget is missing, the report distinguishes that from missing credentials. Old automatically archived exact-proof failures are reconsidered under the versioned gateway without overriding owner policy or marking unverified copy ready.

The existing `npm run build` runs the focused fixture regression before Next.js compilation, independent of GitHub Actions. The fixture does not use live model credentials, make provider calls, or change production data. Render build logs contain only provider names and configuration readiness (not secrets). The normal signed tick reports actual provider request counts and reasons. A successful build is not proof of operational provider access or publication.

To verify operational success: examine the next normal tick's `review_evidence` and the real FAQ/editorial publication events, without triggering an extra model cycle or relaxing the publication proof gates. Keep Watchdog open until actual recovery.
