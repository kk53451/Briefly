-- Run with the local Perfetto trace processor on a Note atrace capture.
-- These slices overlap/nest: do not add them or treat them as frame percentiles.
SELECT t.name AS thread, s.name, count(*) AS n,
  round(avg(s.dur) / 1e6, 2) AS avg_ms,
  round(max(s.dur) / 1e6, 2) AS max_ms
FROM slice s
JOIN thread_track tt ON tt.id = s.track_id
JOIN thread t USING (utid)
WHERE t.upid = (SELECT upid FROM thread WHERE name = 'briefly.preview' LIMIT 1)
  AND s.dur > 0
GROUP BY t.utid, s.name
ORDER BY sum(s.dur) DESC
LIMIT 40;
