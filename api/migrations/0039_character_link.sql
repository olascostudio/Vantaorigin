-- Where to go for more of a character: the comic, the game, the series.
--
-- One address, chosen by the creator and shown on the public page. Empty for
-- every character that already exists, and an empty one shows nothing, so no
-- page changes until its creator adds a link.
--
-- What counts as an address is decided in api/src/explore-link.js.

ALTER TABLE characters ADD COLUMN IF NOT EXISTS link_url text;
