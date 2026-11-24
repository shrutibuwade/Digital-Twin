CREATE TABLE farms (
    id              BIGINT        NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id         BIGINT        NOT NULL,
    name            VARCHAR(100)  NOT NULL,
    boundary_geojson JSON         NOT NULL,
    area_hectares   DECIMAL(10,4) NOT NULL,
    centroid_lat    DECIMAL(9,6)  NOT NULL,
    centroid_lon    DECIMAL(9,6)  NOT NULL,
    created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_farms_user FOREIGN KEY (user_id) REFERENCES users (id)
);