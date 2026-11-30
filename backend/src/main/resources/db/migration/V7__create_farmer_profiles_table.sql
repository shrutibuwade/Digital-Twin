CREATE TABLE farmer_profiles (
    user_id          BIGINT       NOT NULL PRIMARY KEY,
    phone            VARCHAR(15)  NULL,
    village          VARCHAR(100) NULL,
    tehsil           VARCHAR(100) NULL,
    district         VARCHAR(100) NULL,
    state            VARCHAR(100) NULL,
    pin_code         VARCHAR(6)   NULL,
    language         VARCHAR(10)  NOT NULL DEFAULT 'en',
    experience_years INT          NULL,
    updated_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users (id)
);