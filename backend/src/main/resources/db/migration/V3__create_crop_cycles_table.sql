CREATE TABLE crop_cycles (
    id              BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    farm_id         BIGINT       NOT NULL,
    crop_type       VARCHAR(30)  NOT NULL,
    sowing_date     DATE         NOT NULL,
    soil_type       VARCHAR(30)  NOT NULL,
    irrigation_type VARCHAR(30)  NOT NULL,
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_crop_cycles_farm FOREIGN KEY (farm_id) REFERENCES farms (id)
);