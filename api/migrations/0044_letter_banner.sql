-- Whether a letter opens with the Daily banner. On unless somebody takes it
-- off, and a template remembers the choice.
ALTER TABLE newsletter_issues ADD COLUMN IF NOT EXISTS banner boolean NOT NULL DEFAULT true;
ALTER TABLE newsletter_templates ADD COLUMN IF NOT EXISTS banner boolean NOT NULL DEFAULT true;
