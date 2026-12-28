-- A creator writing to the people who subscribed to them.
--
-- Three tables. What a creator is allowed (creator_mail), what they wrote
-- (creator_emails), and who each one is for (creator_email_recipients).
--
-- Nothing here sends anything. Sending stays shut until CREATOR_EMAILS is
-- set to "on" where the API runs.

-- No row means the ordinary case: the free plan, and nothing wrong.
CREATE TABLE IF NOT EXISTS creator_mail (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'premium')),
  -- Set when too many of their emails bounced or were marked as spam.
  paused_at timestamptz,
  paused_reason text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS creator_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sending', 'sent')),

  subject text NOT NULL DEFAULT '',
  -- Already cleaned. See api/src/creator-html.js.
  body text NOT NULL DEFAULT '',
  character_id uuid REFERENCES characters(id) ON DELETE SET NULL,
  -- The character as it was when this was sent, so a sent email still shows
  -- what people received after the character changes or goes.
  character_card jsonb,
  button_text text,
  button_url text,

  recipient_count integer NOT NULL DEFAULT 0,
  sent_count integer NOT NULL DEFAULT 0,

  -- When send was pressed. This is what the monthly limit counts.
  queued_at timestamptz,
  -- When a copy last went out, so several creators take turns.
  last_copy_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS creator_emails_creator_idx
  ON creator_emails(creator_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS creator_emails_status_idx ON creator_emails(status);

-- One row per person per email, written when send is pressed. The unique
-- pair is what makes a second copy to the same person impossible.
CREATE TABLE IF NOT EXISTS creator_email_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email_id uuid NOT NULL REFERENCES creator_emails(id) ON DELETE CASCADE,
  subscriber_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'waiting' CHECK (
    status IN ('waiting', 'claimed', 'sent', 'skipped', 'failed', 'bounced', 'complained')
  ),
  reason text,
  provider_message_id text,
  attempted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS creator_email_recipients_pair_key
  ON creator_email_recipients(email_id, subscriber_id);
CREATE INDEX IF NOT EXISTS creator_email_recipients_status_idx
  ON creator_email_recipients(status, attempted_at);
CREATE INDEX IF NOT EXISTS creator_email_recipients_provider_idx
  ON creator_email_recipients(provider_message_id);

ALTER TABLE creator_mail ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_email_recipients ENABLE ROW LEVEL SECURITY;

-- The log takes a fifth kind of email. It is not marketing: that is our own
-- newsletter, and somebody who left it may still follow a creator.
ALTER TABLE email_log DROP CONSTRAINT IF EXISTS email_log_class_check;
ALTER TABLE email_log ADD CONSTRAINT email_log_class_check CHECK (
  class IN ('transactional', 'service_announcement', 'product_notification', 'marketing', 'creator_email')
);
