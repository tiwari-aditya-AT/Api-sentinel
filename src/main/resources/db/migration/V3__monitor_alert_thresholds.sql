-- Per-monitor latency alert budget. NULL means "no latency alert", only
-- failed checks count as alerts.
ALTER TABLE monitors
    ADD COLUMN alert_response_time_ms INTEGER;

-- Historical record of whether a check was considered an alert at the time it
-- ran. Stored rather than derived so changing a threshold later does not
-- rewrite history.
ALTER TABLE health_checks
    ADD COLUMN alerted BOOLEAN NOT NULL DEFAULT FALSE;
