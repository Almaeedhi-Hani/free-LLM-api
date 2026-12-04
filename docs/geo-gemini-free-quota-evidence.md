# Gemini quota evidence — 2026-12-04

Owner supplied Google AI Studio screenshots and transcribed table: project CLFree, Free tier; 28-day peak usage view. No key values recorded.

| Model | RPM | input TPM | RPD | 80% daily ceiling |
|---|---:|---:|---:|---:|
| Gemini 3.1 Flash Lite | 15 | 250000 | 500 | 400 |
| Gemini 3.5 Flash Lite | 15 | 250000 | 500 | 400 |
| Gemini 3.8 Flash | 5 | 250000 | 20 | 16 |
| Gemini 3.6 Flash | 5 | 250000 | 20 | 16 |
| Gemini 3 Flash | 5 | 250000 | 20 | 16 |
| Gemini 4 Hydrogen | 5 | 250000 | 20 | 16 |
| Gemini 2.5 Flash Lite | 10 | 250000 | 20 | 16 |
| Gemma 4 26B | 30 | 16000 | 14400 | 11520 |
| Gemma 4 31B | 30 | 16000 | 14400 | 11520 |

These are individual displayed ceilings, not additive entitlement or current balance. Peaks such as 59/500 and 63/500 are not today's usage. Zero limits are ineligible; Live API, tools, image/audio and Decisions API are not substitutes for text JSON generation. Gemma needs separate compatibility testing.

Google documentation: https://ai.google.dev/gemini-api/docs/rate-limits and https://ai.google.dev/gemini-api/docs/pricing. Quotas are project-scoped; daily reset is midnight America/Los_Angeles, including DST. Rate limits may change.

## Phase 11: staged preflight

Read-only exact stable-model metadata check using existing GitHub secret. No prompt, model inference, secret output, billing change or new schedule. Successful metadata read does NOT establish project ownership, current tier, remaining quota or OpenAI-compatible skill calls. Existing strict production admission remains unchanged.

## Release gates

1. Bind existing Render and GitHub credential to the same owner-confirmed project, without printing keys.
2. Verify current free tier and project/model quota and day usage through authoritative read-only monitoring or a bounded operator attestation with conservative accounting. Do not equate historical peak with present usage.
3. Central atomic reservation before every actual inference, counting failed/ambiguous attempts and every caller; per-model and aggregate safety budgets; minute limits; Pacific reset; expiration and fail-closed on unknown data.
4. Validate stable-model native and OpenAI-compatible structured output and actual skill roundtrip on a bounded free-only fixture, then compare quality against Groq.
5. Phase 12: prefer eligible Flash Lite for translation/audit, Groq for research, retain free OpenRouter fallback; no automatic paid or zero-quota model selection. Keep original cycle and per-task request caps.
6. Phases 13–16: increase throughput only after measured results, then connect goal metrics to verified GSC, analytics, indexing and competitor evidence; do not close a performance goal merely on publication.

No activation or production migration in this evidence-only change.
