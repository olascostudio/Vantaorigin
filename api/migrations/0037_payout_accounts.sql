-- Where we send somebody's money.
--
-- payout_accounts has existed since 0032 and has never been written to by
-- anything: no route, no code, no row. So this reshapes it rather than
-- adding a second table, and every addition is nullable or defaulted, in
-- case a row exists anywhere this migration has not seen.
--
-- Two things it did not have, both of which the screens need.
--
-- A scope. One person can be a creator and a print shop at once, and is
-- not obliged to be paid into the same account for each: a shop invoices
-- as a company and the same person's comics earn as themself. Keying only
-- on user_id made those one account.
--
-- Who is being paid, as opposed to which account. Nigeria wants a NIN on a
-- payment to a person and a registration number on one to a company, and
-- our own filings have to say who we paid. An account name is not that: it
-- is whatever the bank happens to have typed.

ALTER TABLE payout_accounts
  ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'creator',
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'person',
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS nin text,
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS rc_number text,
  ADD COLUMN IF NOT EXISTS tin text;

-- One account per person per scope. The unique index is what makes "save
-- my payout account" an upsert rather than a question about whether one
-- already exists.
CREATE UNIQUE INDEX IF NOT EXISTS payout_accounts_user_scope_key
  ON payout_accounts(user_id, scope);

-- A change that has been asked for and not yet confirmed.
--
-- Its own table rather than a nullable set of columns on the row above,
-- for one reason: while a change is waiting, two complete accounts exist
-- and exactly one of them is the one we pay. Folding the second into the
-- first means every reader has to remember which columns are live, and the
-- first reader who forgets sends somebody's money to an account they never
-- confirmed.
--
-- The money keeps going to payout_accounts until the link in the email is
-- opened. That is the whole point: somebody who gets into the login still
-- cannot move where the money goes, because they would need the mailbox
-- too.
CREATE TABLE IF NOT EXISTS payout_account_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope text NOT NULL,

  -- The account being asked for, in full. Not a diff against the live row:
  -- a diff would have to be replayed against whatever the live row says at
  -- confirmation time, and that is a different account from the one the
  -- person was looking at when they asked.
  country_code text NOT NULL,
  kind text NOT NULL,
  full_name text,
  nin text,
  company_name text,
  rc_number text,
  tin text,
  bank_name text NOT NULL,
  bank_code text,
  account_number text NOT NULL,
  account_name text NOT NULL,

  -- We store the hash, never the token. A dump of this table cannot be
  -- used to confirm anybody's change.
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS payout_account_changes_token_key
  ON payout_account_changes(token_hash);

-- At most one change waiting per person per scope. A second request
-- replaces the first rather than queueing behind it, and this index is
-- what makes that true in the database and not only in the route.
CREATE UNIQUE INDEX IF NOT EXISTS payout_account_changes_waiting_key
  ON payout_account_changes(user_id, scope)
  WHERE confirmed_at IS NULL AND cancelled_at IS NULL;

ALTER TABLE payout_account_changes ENABLE ROW LEVEL SECURITY;
