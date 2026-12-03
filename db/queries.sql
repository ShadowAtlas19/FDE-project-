-- 1. National trend with accident severity
SELECT year, accidents, fatalities, injuries,
       ROUND(100.0 * fatalities / NULLIF(accidents, 0), 1) AS deaths_per_100
FROM national_summary
ORDER BY year;

-- 2. Five regions with the most reported accidents in 2023
SELECT r.name, s.accidents, s.fatalities
FROM regional_summary AS s JOIN region AS r ON r.region_id = s.region_id
WHERE s.year = 2023
ORDER BY s.accidents DESC, r.name
LIMIT 5;

-- 3. Highest severity among regions with at least 1,000 reported accidents
SELECT r.name, s.accidents, s.fatalities,
       ROUND(100.0 * s.fatalities / NULLIF(s.accidents, 0), 1) AS deaths_per_100
FROM regional_summary AS s JOIN region AS r ON r.region_id = s.region_id
WHERE s.year = 2023 AND s.accidents >= 1000
ORDER BY 100.0 * s.fatalities / NULLIF(s.accidents, 0) DESC, r.name
LIMIT 5;

-- 4. Reported violation categories and share of national accidents in 2023
SELECT v.name, s.accidents,
       ROUND(100.0 * s.accidents / NULLIF(n.accidents, 0), 2) AS share_pct
FROM violation_summary AS s
JOIN violation AS v ON v.violation_id = s.violation_id
JOIN national_summary AS n ON n.year = s.year
WHERE s.year = 2023
ORDER BY s.accidents DESC, v.name;

-- 5. National road categories by accident severity in 2023
SELECT t.name, s.accidents, s.fatalities,
       ROUND(100.0 * s.fatalities / NULLIF(s.accidents, 0), 1) AS deaths_per_100
FROM road_summary AS s JOIN road_type AS t ON t.road_type_id = s.road_type_id
WHERE s.year = 2023
ORDER BY 100.0 * s.fatalities / NULLIF(s.accidents, 0) DESC, t.name;

-- 6. Check the regional rollup against the published national totals
SELECT s.year, COUNT(*) AS regions,
       SUM(s.accidents) - MAX(n.accidents) AS accident_difference,
       SUM(s.fatalities) - MAX(n.fatalities) AS fatality_difference
FROM regional_summary AS s JOIN national_summary AS n ON n.year = s.year
GROUP BY s.year
ORDER BY s.year;
