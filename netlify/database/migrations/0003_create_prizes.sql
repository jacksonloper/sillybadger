-- Prizes the pet has won. src/prize.mjs invents them. "picture" is base64 of RGB pixels,
-- 160 across and 77 down, like the pictures in src/scenes.mjs.
CREATE TABLE prizes (
  id       serial PRIMARY KEY,
  name     text NOT NULL,
  picture  text NOT NULL,
  won_at   timestamptz NOT NULL DEFAULT now()
);
