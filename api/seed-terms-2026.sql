-- Uganda 2026 school terms. Existing records are preserved.
-- Term 1 uses the Ministry's revised 10 February opening date.
-- Correct the demo Term 3 dates previously suggested by the app guide, but
-- leave any school-customized dates untouched.
UPDATE terms
SET start_date = '2026-09-14', end_date = '2026-12-04'
WHERE academic_year = '2026'
  AND term_name = 'Term 3'
  AND start_date = '2026-09-01'
  AND end_date = '2026-12-15';

INSERT INTO terms (academic_year, term_name, start_date, end_date, is_current)
SELECT '2026', 'Term 1', '2026-02-10', '2026-05-01', FALSE
WHERE NOT EXISTS (
    SELECT 1 FROM terms WHERE academic_year = '2026' AND term_name = 'Term 1'
);

INSERT INTO terms (academic_year, term_name, start_date, end_date, is_current)
SELECT '2026', 'Term 2', '2026-05-25', '2026-08-21', FALSE
WHERE NOT EXISTS (
    SELECT 1 FROM terms WHERE academic_year = '2026' AND term_name = 'Term 2'
);

INSERT INTO terms (academic_year, term_name, start_date, end_date, is_current)
SELECT '2026', 'Term 3', '2026-09-14', '2026-12-04', TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM terms WHERE academic_year = '2026' AND term_name = 'Term 3'
);
