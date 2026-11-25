CREATE TABLE ndvi_records (
    id                 BIGINT        NOT NULL AUTO_INCREMENT PRIMARY KEY,
    farm_id            BIGINT        NOT NULL,
    observation_date   DATE          NOT NULL,
    scene_id           VARCHAR(60)   NOT NULL,
    scene_cloud_pct    DECIMAL(5,2)  NULL,
    pixels_in_farm     INT           NOT NULL,
    pixels_used        INT           NOT NULL,
    ndvi_mean          DECIMAL(6,4)  NOT NULL,
    ndvi_min           DECIMAL(6,4)  NOT NULL,
    ndvi_max           DECIMAL(6,4)  NOT NULL,
    ndvi_std           DECIMAL(6,4)  NOT NULL,
    source             VARCHAR(80)   NOT NULL DEFAULT 'Sentinel-2 L2A',
    fetched_at         TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ndvi_farm FOREIGN KEY (farm_id) REFERENCES farms (id),
    CONSTRAINT uq_ndvi_farm_date UNIQUE (farm_id, observation_date)
);