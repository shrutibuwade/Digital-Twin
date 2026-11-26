# Digital twin

## What the twin represents

A digital twin of one farm: a stored, continuously updatable representation of the physical field.

Physical farm -> farm boundary, crop record, weather, satellite observations -> digital farm state -> health score, simulation, 3D view

## State held for each farm

| Part of the state | Source | Status |
|---|---|---|
| Boundary and area | Drawn by the farmer; area recomputed by the backend | Real (user input) |
| Crop, sowing date, soil, irrigation | Entered by the farmer | Real (user input) |
| Crop age and growth stage | Calculated from sowing date and a crop calendar | Derived, simplified model |
| Weather (past days, today) | Open-Meteo | Real data, labelled with source and time |
| Weather (next days) | Open-Meteo forecast | Prediction, flagged `is_forecast` |
| NDVI statistics, history, 6x6 grid | Sentinel-2 L2A | Real satellite data, shown with observation date, never "live" |
| Health score | Rule-based formula | Derived heuristic, assumed parameters |
| What-if outcome | Water balance and yield response | Simulated, relative index only |
| 3D scene | Boundary, plant sample, NDVI grid | Visualization of stored data |

## Update loop

1. Refresh weather and NDVI (on demand today; scheduled refresh is a future step).
2. Store the new observations with their dates.
3. Recompute crop stage and health score from the latest state.
4. The farmer changes inputs in the simulation to explore scenarios.
5. The 3D view and dashboard reflect the updated state.

## What is real and what is not

- Real: farm geometry, farmer inputs, weather, satellite pixels and the NDVI computed from them.
- Derived: crop stage, health score.
- Simulated: the what-if results, using assumed parameters.
- Visual only: the 3D plants are a sample of at most 4000 markers, not a count of real plants, and the colour scale is stretched and approximate.

## Limitations

- The satellite shows the latest clear pass (about every 5 days), so the twin lags reality.
- 10 m pixels give coarse spatial detail on small farms.
- Applied irrigation is not measured, so the water factor is not scored for irrigated farms.
- No soil sensors or field measurements yet; a real deployment would add them.
- Yield in tonnes per hectare, disease detection and the chatbot are not built yet.