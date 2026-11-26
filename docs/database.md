# Database

MySQL 8. The schema is owned by Flyway: migrations live in
`backend/src/main/resources/db/migration` and are never edited after they have run.
New changes are added as a new version file.

## Relationships

users 1 --- N farms 1 --- N crop_cycles
                    farms 1 --- N weather_records
                    farms 1 --- N ndvi_records
                    farms 1 --- N ndvi_grids

Every child table has a foreign key to `farms`, and `farms` has a foreign key to `users`.

## Migrations

| Version | Table | Purpose |
|---|---|---|
| V1 | users | Farmer accounts |
| V2 | farms | Farm boundary, area, centre point |
| V3 | crop_cycles | Crop, sowing date, soil, irrigation |
| V4 | weather_records | Daily weather per farm |
| V5 | ndvi_records | NDVI statistics per observation date |
| V6 | ndvi_grids | 6x6 NDVI grid per observation date |

## Tables

### users
| Column | Type | Notes |
|---|---|---|
| id | BIGINT PK | auto increment |
| full_name | VARCHAR(100) | |
| email | VARCHAR(150) | unique |
| password_hash | VARCHAR(255) | BCrypt hash, never the password |
| created_at | TIMESTAMP | |

### farms
| Column | Type | Notes |
|---|---|---|
| id | BIGINT PK | |
| user_id | BIGINT FK | owner |
| name | VARCHAR(100) | |
| boundary_geojson | JSON | list of [lat, lon] corners |
| area_hectares | DECIMAL(10,4) | calculated by the backend |
| centroid_lat, centroid_lon | DECIMAL(9,6) | used for weather lookup |
| created_at | TIMESTAMP | |

### crop_cycles
| Column | Type | Notes |
|---|---|---|
| id | BIGINT PK | |
| farm_id | BIGINT FK | |
| crop_type | VARCHAR(30) | validated against the crop config |
| sowing_date | DATE | crop age and stage are calculated from it |
| soil_type | VARCHAR(30) | |
| irrigation_type | VARCHAR(30) | |
| created_at | TIMESTAMP | latest row is the current crop |

Expected harvest date is not stored; it is derived from the crop config.

### weather_records
| Column | Type | Notes |
|---|---|---|
| farm_id, record_date | unique together | one row per farm per day |
| temp_max_c, temp_min_c, precip_mm, et0_mm | DECIMAL | et0 = FAO-56 reference evapotranspiration |
| is_forecast | BOOLEAN | separates predictions from observations |
| source, fetched_at | | provenance |

### ndvi_records
| Column | Type | Notes |
|---|---|---|
| farm_id, observation_date | unique together | satellite pass date, not fetch date |
| scene_id | VARCHAR(60) | Sentinel-2 scene |
| scene_cloud_pct | DECIMAL(5,2) | |
| pixels_in_farm, pixels_used | INT | how much of the farm was clear |
| ndvi_mean, ndvi_min, ndvi_max, ndvi_std | DECIMAL(6,4) | per-pixel NDVI statistics |
| source, fetched_at | | provenance |

### ndvi_grids
| Column | Type | Notes |
|---|---|---|
| farm_id, observation_date | unique together | |
| scene_id, cells, pixels_used | | |
| grid_json | JSON | rows north to south, columns west to east; null = no clear pixels |

## Design notes

- Re-fetching the same day or scene updates the row (upsert), so there are no duplicates.
- Foreign keys keep data consistent: a farm cannot belong to a missing user.
- Values are stored with the date they describe, so history can be charted and nothing is shown as live.