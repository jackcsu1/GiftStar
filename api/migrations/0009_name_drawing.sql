-- Christmas 2026 name drawing. People are matched by exact name.
-- Grandpa Roger is the existing roster row; he is not renamed and no new person is created.
-- A name that is missing or belongs to more than one person is not guessed.
-- An empty people table (a fresh local database) skips the seed.
-- A database that already has people, but where one of these names is not
-- exactly one row, aborts this migration so the draw is not half-loaded.

CREATE TABLE draw_seed_guard (ok INTEGER NOT NULL CHECK (ok = 1));
INSERT INTO draw_seed_guard (ok)
SELECT CASE
  WHEN (SELECT COUNT(*) FROM people) = 0 THEN 1
  WHEN (SELECT COUNT(*) FROM people WHERE name = 'Chelsea') = 1
   AND (SELECT COUNT(*) FROM people WHERE name = 'Allison') = 1
   AND (SELECT COUNT(*) FROM people WHERE name = 'Britt') = 1
   AND (SELECT COUNT(*) FROM people WHERE name = 'Matt') = 1
   AND (SELECT COUNT(*) FROM people WHERE name = 'Grandpa Roger') = 1
  THEN 1
  ELSE 0
END;
DROP TABLE draw_seed_guard;

INSERT INTO draws (id, name, created_at)
SELECT 'christmas-2026-names', 'Christmas 2026', 1767225600000
WHERE (SELECT COUNT(*) FROM people WHERE name = 'Chelsea') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Allison') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Britt') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Matt') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Grandpa Roger') = 1
  AND NOT EXISTS (SELECT 1 FROM draws WHERE id = 'christmas-2026-names');

INSERT INTO draw_assignments (draw_id, giver_id, recipient_id)
SELECT 'christmas-2026-names', g.id, r.id
FROM people g
JOIN people r ON r.name = 'Allison' AND (SELECT COUNT(*) FROM people WHERE name = 'Allison') = 1
WHERE g.name = 'Chelsea' AND (SELECT COUNT(*) FROM people WHERE name = 'Chelsea') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Britt') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Matt') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Grandpa Roger') = 1
  AND EXISTS (SELECT 1 FROM draws WHERE id = 'christmas-2026-names')
  AND NOT EXISTS (SELECT 1 FROM draw_assignments WHERE draw_id = 'christmas-2026-names' AND giver_id = g.id);

INSERT INTO draw_assignments (draw_id, giver_id, recipient_id)
SELECT 'christmas-2026-names', g.id, r.id
FROM people g
JOIN people r ON r.name = 'Matt' AND (SELECT COUNT(*) FROM people WHERE name = 'Matt') = 1
WHERE g.name = 'Britt' AND (SELECT COUNT(*) FROM people WHERE name = 'Britt') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Chelsea') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Allison') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Grandpa Roger') = 1
  AND EXISTS (SELECT 1 FROM draws WHERE id = 'christmas-2026-names')
  AND NOT EXISTS (SELECT 1 FROM draw_assignments WHERE draw_id = 'christmas-2026-names' AND giver_id = g.id);

INSERT INTO draw_assignments (draw_id, giver_id, recipient_id)
SELECT 'christmas-2026-names', g.id, r.id
FROM people g
JOIN people r ON r.name = 'Chelsea' AND (SELECT COUNT(*) FROM people WHERE name = 'Chelsea') = 1
WHERE g.name = 'Grandpa Roger' AND (SELECT COUNT(*) FROM people WHERE name = 'Grandpa Roger') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Allison') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Britt') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Matt') = 1
  AND EXISTS (SELECT 1 FROM draws WHERE id = 'christmas-2026-names')
  AND NOT EXISTS (SELECT 1 FROM draw_assignments WHERE draw_id = 'christmas-2026-names' AND giver_id = g.id);

INSERT INTO draw_assignments (draw_id, giver_id, recipient_id)
SELECT 'christmas-2026-names', g.id, r.id
FROM people g
JOIN people r ON r.name = 'Britt' AND (SELECT COUNT(*) FROM people WHERE name = 'Britt') = 1
WHERE g.name = 'Allison' AND (SELECT COUNT(*) FROM people WHERE name = 'Allison') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Chelsea') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Matt') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Grandpa Roger') = 1
  AND EXISTS (SELECT 1 FROM draws WHERE id = 'christmas-2026-names')
  AND NOT EXISTS (SELECT 1 FROM draw_assignments WHERE draw_id = 'christmas-2026-names' AND giver_id = g.id);

INSERT INTO draw_assignments (draw_id, giver_id, recipient_id)
SELECT 'christmas-2026-names', g.id, r.id
FROM people g
JOIN people r ON r.name = 'Grandpa Roger' AND (SELECT COUNT(*) FROM people WHERE name = 'Grandpa Roger') = 1
WHERE g.name = 'Matt' AND (SELECT COUNT(*) FROM people WHERE name = 'Matt') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Chelsea') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Allison') = 1
  AND (SELECT COUNT(*) FROM people WHERE name = 'Britt') = 1
  AND EXISTS (SELECT 1 FROM draws WHERE id = 'christmas-2026-names')
  AND NOT EXISTS (SELECT 1 FROM draw_assignments WHERE draw_id = 'christmas-2026-names' AND giver_id = g.id);

INSERT INTO draw_exclusions (draw_id, person_a, person_b)
SELECT 'christmas-2026-names',
  CASE WHEN a.id < b.id THEN a.id ELSE b.id END,
  CASE WHEN a.id < b.id THEN b.id ELSE a.id END
FROM people a
JOIN people b ON b.name = 'Britt' AND (SELECT COUNT(*) FROM people WHERE name = 'Britt') = 1
WHERE a.name = 'Chelsea' AND (SELECT COUNT(*) FROM people WHERE name = 'Chelsea') = 1
  AND EXISTS (SELECT 1 FROM draws WHERE id = 'christmas-2026-names')
  AND NOT EXISTS (
    SELECT 1 FROM draw_exclusions e
    WHERE e.draw_id = 'christmas-2026-names'
      AND e.person_a = CASE WHEN a.id < b.id THEN a.id ELSE b.id END
      AND e.person_b = CASE WHEN a.id < b.id THEN b.id ELSE a.id END
  );

INSERT INTO draw_exclusions (draw_id, person_a, person_b)
SELECT 'christmas-2026-names',
  CASE WHEN a.id < b.id THEN a.id ELSE b.id END,
  CASE WHEN a.id < b.id THEN b.id ELSE a.id END
FROM people a
JOIN people b ON b.name = 'Matt' AND (SELECT COUNT(*) FROM people WHERE name = 'Matt') = 1
WHERE a.name = 'Allison' AND (SELECT COUNT(*) FROM people WHERE name = 'Allison') = 1
  AND EXISTS (SELECT 1 FROM draws WHERE id = 'christmas-2026-names')
  AND NOT EXISTS (
    SELECT 1 FROM draw_exclusions e
    WHERE e.draw_id = 'christmas-2026-names'
      AND e.person_a = CASE WHEN a.id < b.id THEN a.id ELSE b.id END
      AND e.person_b = CASE WHEN a.id < b.id THEN b.id ELSE a.id END
  );
