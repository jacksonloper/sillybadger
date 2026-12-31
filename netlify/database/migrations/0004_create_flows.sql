-- Where each device has got to in the prize screens. What's in "state" is up to src/flow.mjs.
-- "device" is a hash of the id the device sends.
CREATE TABLE flows (
  device      text PRIMARY KEY,
  state       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
