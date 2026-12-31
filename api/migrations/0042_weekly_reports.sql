-- The Monday report a creator gets about their own page.
--
-- One row per creator per week, written before anything is sent, so a
-- restart carries on and nobody gets the same week twice. The figures and
-- the goal are kept as they were on the day.

CREATE TABLE IF NOT EXISTS weekly_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- The Monday the week began.
  week date NOT NULL,
  figures jsonb NOT NULL,
  -- Turns the reports off from an inbox, with nobody signed in.
  token text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'claimed', 'sent', 'skipped', 'failed')),
  reason text,
  attempted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, week)
);

CREATE INDEX IF NOT EXISTS weekly_reports_week_idx ON weekly_reports (week, status);
CREATE INDEX IF NOT EXISTS weekly_reports_attempted_idx ON weekly_reports (attempted_at);

ALTER TABLE weekly_reports ENABLE ROW LEVEL SECURITY;

-- "Unsubscribe from everything" and the newsletter's own unsubscribe were
-- recorded the same way, so anybody who pressed either starts with this off.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'email_preferences' AND column_name = 'notify_weekly_report'
  ) THEN
    ALTER TABLE email_preferences ADD COLUMN notify_weekly_report boolean NOT NULL DEFAULT true;
    UPDATE email_preferences SET notify_weekly_report = false WHERE marketing_status = 'unsubscribed';
  END IF;
END $$;

-- When a character first went public, so one drafted long ago and published
-- this week counts as new. Those already public keep the day they were made.
ALTER TABLE characters ADD COLUMN IF NOT EXISTS published_at timestamptz;
UPDATE characters SET published_at = created_at WHERE is_public AND published_at IS NULL;
