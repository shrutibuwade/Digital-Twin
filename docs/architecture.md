# Architecture

## Overview

The system follows the digital twin loop:

Physical farm -> data collection -> digital representation -> analysis -> recommendation / simulation

## Components

| Component | Technology | Port | Responsibility |
|---|---|---|---|
| Frontend | React, Vite | 5173 | Pages, map, charts, 3D twin |
| Backend | Spring Boot (Java 21) | 8080 | Auth, farms, crops, weather, orchestration, scoring |
| AI service | FastAPI (Python) | 8000 | Satellite reading, NDVI calculation (internal only) |
| Database | MySQL 8 (Docker) | 3307 | Persistent storage, schema by Flyway |

External sources: Open-Meteo (weather), Sentinel-2 L2A via Element 84 Earth Search (satellite).

## Data flow

1. The farmer draws a boundary on a map. The browser sends corners to the backend.
2. The backend validates them, calculates the area itself and stores the farm.
3. Weather: the backend calls Open-Meteo for the farm centre and stores daily rows.
4. NDVI: the backend sends the stored boundary to the AI service. The AI service finds the latest
   clear Sentinel-2 scene, reads Red and NIR pixels inside the polygon, masks clouds with the scene
   classification layer, computes NDVI per pixel and returns statistics, history or a 6x6 grid.
   The backend stores the result.
5. The backend combines crop stage, NDVI, NDVI trend and weather into a health score.
6. The simulation module runs a baseline and a scenario through a water balance and a yield response.
7. The frontend shows the results, including a 3D scene coloured by the stored NDVI grid.

## Design decisions

- The browser only talks to the backend. The AI service is internal.
- Authentication: BCrypt password hashes, stateless JWT, ownership checked on every farm endpoint.
- The backend never trusts client calculations (area is recomputed server side).
- All numbers come from deterministic code. No random or invented values.
- Satellite data is periodic, so every value shows its observation date.
- Failures of external services return 503 instead of crashing; the UI shows the reason.

## Security

- Secrets (DB password, JWT secret) come from environment variables and are never committed.
- Farm endpoints return 404 for farms the user does not own.
- Inputs are validated (coordinates, crop and soil lists, date ranges, simulation ranges).