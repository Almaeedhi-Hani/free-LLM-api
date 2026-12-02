-- Activated after confirming the admission-aware release is live on Render.
-- No new model run: retry only a failed, unclaimed existing slot.
SELECT cron.schedule('v3-central-recovery-3h','3 */3 * * *','SELECT private_scheduler.retry_v3_central_unclaimed();');
