-- Who pays for Premium. Polar takes the money and keeps the card; this is
-- only what Polar last told us about each subscription.
--
-- creator_mail.plan is left alone. It is how Premium is given away by hand,
-- and a payment ending must not take back a gift.
CREATE TABLE IF NOT EXISTS premium_subscriptions (
  polar_id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Whose card page to open.
  customer_id text NOT NULL,
  product_id text NOT NULL,
  -- Polar's own word for it. What counts as Premium is decided in premium.js.
  status text NOT NULL,
  current_period_end timestamptz,
  -- They cancelled, and keep what they paid for until the period ends.
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- When Polar last changed it, so an older answer never overwrites a newer one.
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS premium_subscriptions_user_idx ON premium_subscriptions(user_id);

ALTER TABLE premium_subscriptions ENABLE ROW LEVEL SECURITY;

-- Accounts deleted lately, by id and nothing else. A payment page left open
-- can still be paid after its account has gone, and this is how we know to
-- stop it rather than let it renew. Cleared after fourteen days.
CREATE TABLE IF NOT EXISTS premium_gone (
  user_id uuid PRIMARY KEY,
  gone_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE premium_gone ENABLE ROW LEVEL SECURITY;
