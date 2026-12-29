# Retiring the autonomous automation ("secret weapon")

Owner decision, 2026-12-20: delete the weapon and replace it with a light
system operated by Muse (weekly market/competitor/indexing check, one
human-approved content piece per week, lead follow-up). No free-provider
dependence, no autonomous publishing.

Done before this change:
- Encrypted backup exported and restore-proven in an isolated database
  (32 tables, 20,813 rows, diff empty).
- Central Supabase cron jobs disabled (not deleted).

This change:
- Removes the weapon's GitHub workflows (central orchestrator, GEO
  analysis, daily auto-publication, autonomous maintenance, market radar,
  provider probes, weekly report generation, LLM feed optimization).
- Retires cron/agent/market/unified/central API routes and the GEO
  auto-publication + worker-notify endpoints (HTTP 410, no work done).
- Keeps: public site, published content, admin dashboard view/review,
  package requests, GSC sync checks, regression/check workflows.

2026-12-29 owner confirmed permanent removal of the old system, not a redesign. Removed legacy navigation, runtime, provider install and obsolete jobs from code; retired routes only return HTTP 410. Current site, published content, customer requests, six-language analytics, and GSC remain independent.
