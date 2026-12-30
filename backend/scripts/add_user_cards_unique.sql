-- For databases created before user_cards had UNIQUE (user_id, card_id).
-- Fails without changing anything if duplicates already exist. Find them first with:
--   SELECT user_id, card_id, COUNT(*) FROM user_cards GROUP BY 1, 2 HAVING COUNT(*) > 1;

CREATE UNIQUE INDEX IF NOT EXISTS user_cards_user_id_card_id_key
ON user_cards(user_id, card_id);
