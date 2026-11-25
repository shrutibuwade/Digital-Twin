CREATE TABLE weather_records (
    id            BIGINT        NOT NULL AUTO_INCREMENT PRIMARY KEY,
    farm_id       BIGINT        NOT NULL,
    record_date   DATE          NOT NULL,
    temp_max_c    DECIMAL(5,2)  NULL,
    temp_min_c    DECIMAL(5,2)  NULL,
    precip_mm     DECIMAL(6,2)  NULL,
    et0_mm        DECIMAL(5,2)  NULL,
    is_forecast   BOOLEAN       NOT NULL,
    source        VARCHAR(30)   NOT NULL DEFAULT 'Open-Meteo',
    fetched_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_weather_farm FOREIGN KEY (farm_id) REFERENCES farms (id),
    CONSTRAINT uq_weather_farm_date UNIQUE (farm_id, record_date)
);