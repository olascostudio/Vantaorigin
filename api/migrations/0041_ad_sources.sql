-- Which ad or shared link people came from.
--
-- Two tables, and neither follows anybody. ad_visits is a tally: so many
-- arrivals from this ad on this day, with nothing about who. signup_sources
-- is one line beside an account saying which ad it came through, and it goes
-- when the account goes.

CREATE TABLE IF NOT EXISTS ad_visits (
  day date NOT NULL,
  source text NOT NULL,
  campaign text NOT NULL DEFAULT '',
  ad text NOT NULL DEFAULT '',
  visits integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, source, campaign, ad)
);

CREATE TABLE IF NOT EXISTS signup_sources (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  source text NOT NULL,
  campaign text NOT NULL DEFAULT '',
  ad text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE ad_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE signup_sources ENABLE ROW LEVEL SECURITY;
