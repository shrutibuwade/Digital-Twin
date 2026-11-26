CREATE TABLE ndvi_grids (
    id                BIGINT      NOT NULL AUTO_INCREMENT PRIMARY KEY,
    farm_id           BIGINT      NOT NULL,
    observation_date  DATE        NOT NULL,
    scene_id          VARCHAR(60) NOT NULL,
    cells             INT         NOT NULL,
    grid_json         JSON        NOT NULL,
    pixels_used       INT         NOT NULL,
    fetched_at        TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_grid_farm FOREIGN KEY (farm_id) REFERENCES farms (id),
    CONSTRAINT uq_grid_farm_date UNIQUE (farm_id, observation_date)
);