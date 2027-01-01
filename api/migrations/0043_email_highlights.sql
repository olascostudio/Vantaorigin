-- A highlight a creator puts under the message in an email to subscribers.
-- The card is the highlight as it was when the email was sent.
ALTER TABLE creator_emails
  ADD COLUMN IF NOT EXISTS highlight_id uuid REFERENCES highlights(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS highlight_card jsonb;
CREATE INDEX IF NOT EXISTS creator_emails_highlight_idx ON creator_emails (highlight_id);
