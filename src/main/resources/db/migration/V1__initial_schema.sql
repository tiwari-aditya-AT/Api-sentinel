CREATE TABLE app_users (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE monitors (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    url VARCHAR(2048) NOT NULL,
    check_interval_seconds INTEGER NOT NULL,
    active BOOLEAN NOT NULL,
    created_at TIMESTAMP NOT NULL,
    owner_id BIGINT NOT NULL REFERENCES app_users(id)
);

CREATE TABLE health_checks (
    id BIGSERIAL PRIMARY KEY,
    status VARCHAR(255) NOT NULL,
    http_status_code INTEGER,
    response_time_ms BIGINT NOT NULL,
    checked_at TIMESTAMP NOT NULL,
    monitor_id BIGINT NOT NULL REFERENCES monitors(id) ON DELETE CASCADE
);

CREATE INDEX idx_health_checks_monitor_checked_at
    ON health_checks (monitor_id, checked_at DESC);

CREATE TABLE incidents (
    id BIGSERIAL PRIMARY KEY,
    status VARCHAR(255) NOT NULL,
    started_at TIMESTAMP NOT NULL,
    resolved_at TIMESTAMP,
    monitor_id BIGINT NOT NULL REFERENCES monitors(id) ON DELETE CASCADE
);

CREATE INDEX idx_incidents_monitor_status
    ON incidents (monitor_id, status);
