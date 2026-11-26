# Digital Twin Farm (KrishiMitra)

AI-assisted agriculture digital twin for an M.Tech project. A farmer draws a farm
boundary on a satellite map, records the crop, and the system combines weather,
Sentinel-2 NDVI and a crop-stage model into a health score, a what-if simulation
and a 3D view of the farm.

## Architecture

React (5173) -> Spring Boot (8080) -> MySQL (3307, Docker)
                                   -> FastAPI AI service (8000) -> Sentinel-2 (STAC)
Weather: Spring Boot -> Open-Meteo

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS, Leaflet, Recharts, three.js |
| Backend | Java 21, Spring Boot, Spring Security (JWT), Flyway |
| Database | MySQL 8 (Docker) |
| AI service | Python, FastAPI, rasterio, pystac-client, NumPy |

## Run locally

1. Copy `.env.example` to `.env` and set your own passwords (never commit `.env`).
2. MySQL: `docker compose up -d`
3. AI service: `cd ai-service; .venv\Scripts\Activate.ps1; uvicorn app.main:app --reload`
4. Backend: set `DB_PASSWORD` and `JWT_SECRET`, then `cd backend; .\mvnw.cmd spring-boot:run`
5. Frontend: `cd frontend; npm install; npm run dev`, then open http://localhost:5173

## Implemented

- Register, login, JWT-protected pages
- Farm boundary on satellite map, server-side area calculation
- Crop cycles and a simplified growth-stage model
- Weather from Open-Meteo, stored per day (forecast flagged)
- Sentinel-2 NDVI: farm statistics, history, 6x6 grid (cloud masked)
- Rule-based crop health score with explained factors
- What-if simulation (FAO-56 style water balance, FAO-33 yield response)
- 3D twin with plants coloured by real NDVI

## Honest limitations

- Sentinel-2 revisits about every 5 days; the app shows the latest clear observation, never "live".
- Health score and simulation are prototype heuristics with assumed parameters, not calibrated models.
- Crop stage lengths are typical values for central India.
- Not yet built: yield model (tonnes/ha), disease detection, chatbot.