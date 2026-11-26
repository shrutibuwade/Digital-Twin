# API documentation

Base URL: `http://localhost:8080`. All endpoints except those marked **public** need the header
`Authorization: Bearer <token>`. Farm endpoints return 404 for farms the user does not own.

## Authentication

| Method | Path | Purpose | Notes |
|---|---|---|---|
| POST | /api/auth/register | Create account | public. 201, 400 invalid input, 409 duplicate email |
| POST | /api/auth/login | Get a JWT | public. 200 with token, 401 invalid credentials |
| GET | /api/me | Current user email | 401 without a valid token |

## System

| Method | Path | Purpose |
|---|---|---|
| GET | /api/status | Backend status (public) |
| GET | /api/system | Backend, AI service and database status (public) |
| GET | /api/ndvi?nir=&red= | NDVI of two reflectance values, via the AI service (public) |

## Farms

| Method | Path | Purpose | Notes |
|---|---|---|---|
| POST | /api/farms | Save a farm | Body: `name`, `corners` [[lat, lon], ...]. Area calculated server side. 201 |
| GET | /api/farms | List the user's farms | |
| GET | /api/farms/{id} | One farm with boundary | 404 if not owned |

## Crop

| Method | Path | Purpose | Notes |
|---|---|---|---|
| POST | /api/farms/{id}/crop | Set crop | Body: `cropType`, `sowingDate`, `soilType`, `irrigationType`. Validated against fixed lists |
| GET | /api/farms/{id}/crop | Current crop | Adds age, growth stage, day in stage, expected harvest |

## Weather

| Method | Path | Purpose | Notes |
|---|---|---|---|
| GET | /api/farms/{id}/weather | Current weather, 7 past days, 2 forecast days | Fetched from Open-Meteo and stored. 503 if unavailable |

## NDVI

| Method | Path | Purpose | Notes |
|---|---|---|---|
| POST | /api/farms/{id}/ndvi/refresh | Latest clear Sentinel-2 observation | Calls the AI service, stores it. Can take up to a minute |
| POST | /api/farms/{id}/ndvi/backfill | Past clear observations (last 60 days) | Stores one row per date |
| GET | /api/farms/{id}/ndvi | Stored NDVI history | Oldest first |
| POST | /api/farms/{id}/ndvi/grid/refresh | 6x6 NDVI grid | Stores the latest grid |
| GET | /api/farms/{id}/ndvi/grid | Latest stored grid | `gridJson` text, null cells = no clear pixels |

## Health and simulation

| Method | Path | Purpose | Notes |
|---|---|---|---|
| GET | /api/farms/{id}/health | Health score 0 to 100 | Returns score, category and each factor with explanation |
| POST | /api/farms/{id}/simulate | What-if scenario | Body: `tempChangeC`, `rainChangePercent`, `baselineIrrigationMm`, `irrigationMm`. Returns baseline, scenario and yield index change |

## AI service (internal, port 8000)

| Method | Path | Purpose |
|---|---|---|
| GET | /health | Service status |
| GET | /ndvi | NDVI from NIR and Red |
| POST | /ndvi/farm | Latest clear NDVI for a polygon |
| POST | /ndvi/farm/history | NDVI per clear scene |
| POST | /ndvi/farm/grid | 6x6 NDVI grid |

Only the backend calls these. They are not exposed to the browser.

## Error codes

| Code | Meaning |
|---|---|
| 400 | Invalid input |
| 401 | Missing, expired or invalid token |
| 404 | Not found, or not owned by the user |
| 409 | Conflict (duplicate email, or no stored weather yet) |
| 503 | External service (satellite, weather, AI service) unavailable |