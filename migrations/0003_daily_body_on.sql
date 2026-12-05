-- The day the stored sentence was written. The cron only shows it if that day
-- is today or yesterday: a streak phrase queued days ago would be a lie.
ALTER TABLE push_reminder ADD COLUMN daily_body_on TEXT;
