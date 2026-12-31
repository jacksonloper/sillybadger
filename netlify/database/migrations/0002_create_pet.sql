-- The one pet that every device shares. What's in "state" is up to src/pet.mjs.
CREATE TABLE pet (
  id       integer PRIMARY KEY CHECK (id = 1),
  version  integer NOT NULL,
  state    jsonb NOT NULL
);
