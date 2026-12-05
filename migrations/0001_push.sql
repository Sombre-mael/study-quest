-- One row per device that accepted push notifications. There is no account:
-- the endpoint is the only identity, and it is the push service's own.
CREATE TABLE IF NOT EXISTS push_reminder (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  -- The day a reminder should go out, as YYYY-MM-DD; NULL means nothing queued.
  remind_on TEXT,
  title TEXT,
  body TEXT,
  -- A path inside the app, opened when the notification is tapped.
  url TEXT,
  created_at TEXT NOT NULL,
  sent_at TEXT,
  fail_count INTEGER NOT NULL DEFAULT 0
);

-- The cron only ever reads the queued rows.
CREATE INDEX IF NOT EXISTS push_reminder_due ON push_reminder (remind_on) WHERE remind_on IS NOT NULL;
