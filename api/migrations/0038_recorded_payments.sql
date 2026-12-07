-- A payment that did not come through a gateway.
--
-- payment_provider could only say 'paystack' or 'stripe', which was true
-- while the only imagined way to pay was a card. Neither is connected yet,
-- and nothing anywhere moved an order off pending_payment, so every order
-- ever placed sat there: the print shop saw the job and could not start it.
--
-- Money that arrives by transfer is the ordinary case here, not a
-- workaround, and it will stay ordinary after a gateway is connected: a
-- transfer still has to be recorded by hand, because it did not come
-- through the gateway. So the column learns to say so rather than being
-- left null and the truth living only in a note.
--
-- Named by how the money arrived, not by who recorded it. 'manual' would
-- describe the typing rather than the payment.
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_payment_provider_check;

ALTER TABLE orders
  ADD CONSTRAINT orders_payment_provider_check
  CHECK (payment_provider IN ('paystack', 'stripe', 'bank_transfer', 'cash'));
