CREATE TABLE devices (
  id          text PRIMARY KEY,
  last_button text NOT NULL,
  a_count     integer NOT NULL DEFAULT 0,
  b_count     integer NOT NULL DEFAULT 0,
  c_count     integer NOT NULL DEFAULT 0,
  up_count    integer NOT NULL DEFAULT 0,
  down_count  integer NOT NULL DEFAULT 0,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
