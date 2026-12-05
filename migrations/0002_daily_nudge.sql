-- The daily nudge: a reminder at the hour the player chose, sent even when the
-- app is closed. `daily_hour` NULL means the switch is off.
ALTER TABLE push_reminder ADD COLUMN daily_hour INTEGER;
-- Minutes to add to UTC to get the device's local time, fixed when it syncs.
ALTER TABLE push_reminder ADD COLUMN tz_offset INTEGER NOT NULL DEFAULT 0;
-- The sentence to show, rewritten by the app on every open (streak, minutes left).
ALTER TABLE push_reminder ADD COLUMN daily_body TEXT;
-- The local day the last daily nudge went out, so it never repeats.
ALTER TABLE push_reminder ADD COLUMN daily_sent_on TEXT;
-- The local day the player studied, so a nudge is skipped on a day already kept.
ALTER TABLE push_reminder ADD COLUMN studied_on TEXT;

CREATE INDEX IF NOT EXISTS push_reminder_daily ON push_reminder (daily_hour) WHERE daily_hour IS NOT NULL;
