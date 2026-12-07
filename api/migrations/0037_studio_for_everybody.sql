-- Studio stops being a room you are let into.
--
-- It was invitation only while it was half built: studio_members held the
-- people who had accepted one. It works end to end now, so every account
-- gets it, and new accounts get it as they are made.
--
-- The table stays rather than the gate being torn out, because the two are
-- not the same thing. A row is still what inStudio() asks for, so taking
-- one person's Studio away is still a delete, and the day there is a reason
-- to hold somebody out, there is somewhere to say so.
--
-- invited_email stays null for these: nobody invited them.
INSERT INTO studio_members (user_id)
SELECT id FROM users
ON CONFLICT (user_id) DO NOTHING;
