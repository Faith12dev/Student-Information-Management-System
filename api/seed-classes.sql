-- Standard Uganda nursery, primary, and secondary class options.
-- This is safe to re-run: an existing class with the same level, name, and
-- no stream is left untouched.
INSERT INTO classes (class_name, stream, school_level, capacity)
SELECT seed.class_name, NULL, seed.school_level, NULL
FROM (
    SELECT 'Baby Class' AS class_name, 'Nursery' AS school_level
    UNION ALL SELECT 'Middle Class', 'Nursery'
    UNION ALL SELECT 'Top Class', 'Nursery'
    UNION ALL SELECT 'P.1', 'Primary'
    UNION ALL SELECT 'P.2', 'Primary'
    UNION ALL SELECT 'P.3', 'Primary'
    UNION ALL SELECT 'P.4', 'Primary'
    UNION ALL SELECT 'P.5', 'Primary'
    UNION ALL SELECT 'P.6', 'Primary'
    UNION ALL SELECT 'P.7', 'Primary'
    UNION ALL SELECT 'S.1', 'Secondary'
    UNION ALL SELECT 'S.2', 'Secondary'
    UNION ALL SELECT 'S.3', 'Secondary'
    UNION ALL SELECT 'S.4', 'Secondary'
    UNION ALL SELECT 'S.5', 'Secondary'
    UNION ALL SELECT 'S.6', 'Secondary'
) AS seed
WHERE NOT EXISTS (
    SELECT 1
    FROM classes AS existing
    WHERE existing.class_name = seed.class_name
      AND existing.school_level = seed.school_level
      AND existing.stream IS NULL
);
