-- Named Secret Santa draws. A year can have more than one (separate family
-- groups). Each person in a draw gives once and receives once.
-- An exclusion is unordered: neither person may draw the other.

CREATE TABLE draws (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);

CREATE TABLE draw_assignments (
  draw_id TEXT NOT NULL REFERENCES draws(id) ON DELETE CASCADE,
  giver_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (draw_id, giver_id),
  UNIQUE (draw_id, recipient_id),
  CHECK (giver_id != recipient_id)
);

CREATE TABLE draw_exclusions (
  draw_id TEXT NOT NULL REFERENCES draws(id) ON DELETE CASCADE,
  person_a TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  person_b TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (draw_id, person_a, person_b),
  CHECK (person_a < person_b)
);
