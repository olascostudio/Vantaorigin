-- A print shop asking to work with us.
--
-- Until now the only way in was an invitation, so a shop that found us on
-- its own had nowhere to knock and we had no record that it had tried.
-- This is that record. It is not a printer: it is a request to become one,
-- and it holds nothing that could pay anybody.
--
-- Deliberately no bank details. An application we may turn down should not
-- leave us holding somebody's account number, and there is no account yet
-- to attach one to. That is asked after approval, in payout_accounts,
-- behind a sign-in.
--
-- Approving one creates a printers row and a printer_invites row, which is
-- the door that already exists. Nothing here shortcuts it: a shop still
-- accepts the agreement through the invite link before it can see a job or
-- a buyer's address.

CREATE TABLE IF NOT EXISTS printer_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- 'waiting' until somebody looks, then 'approved' or 'declined'.
  status text NOT NULL DEFAULT 'waiting',

  -- The shop
  trading_name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  street text NOT NULL,
  area text,
  city text NOT NULL,
  country_code text NOT NULL DEFAULT 'NG',
  ask_for text,

  -- Who we would be paying. 'person' or 'company'.
  kind text NOT NULL,
  full_name text,
  nin text,
  company_name text,
  rc_number text,
  tin text,
  vat text,

  -- What they run. Prose, for our eyes: it tells us who we are dealing
  -- with and decides nothing. Binding and trim size decide which jobs are
  -- offered, and those are the columns below.
  presses text,
  finishing text,
  shop_note text,

  -- What they can make. formats is our own fixed catalogue, so two shops
  -- can be compared on the same size.
  formats jsonb NOT NULL DEFAULT '[]'::jsonb,
  min_pages integer,
  max_pages integer,
  paper text,
  turnaround_days integer,
  working_days text,

  -- What they charge us, in minor units, like every other money column
  -- here. Naira has no half kobo and a float would eventually lose one.
  price_mono_minor bigint,
  price_colour_minor bigint,
  price_saddle_minor bigint,
  price_perfect_minor bigint,
  price_pack_minor bigint,
  included text,

  -- The decision
  decided_at timestamptz,
  decided_by uuid REFERENCES users(id) ON DELETE SET NULL,
  decision_note text,
  -- Set when approved: the shop this application became.
  printer_id uuid REFERENCES printers(id) ON DELETE SET NULL,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS printer_applications_status_idx
  ON printer_applications(status, created_at DESC);

-- One application waiting per address. A shop that fills the form twice
-- is a shop that was not sure it went through, not two shops, and two
-- rows in the queue means somebody reviews the stale one.
CREATE UNIQUE INDEX IF NOT EXISTS printer_applications_waiting_email_key
  ON printer_applications(lower(email))
  WHERE status = 'waiting';

ALTER TABLE printer_applications ENABLE ROW LEVEL SECURITY;
