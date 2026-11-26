# Models and calculations

Important: nothing here is a trained machine-learning model yet. Every number comes from
deterministic code (formulas and rules). The parameters marked "assumed" are typical or
chosen values, not calibrated against measured yield data. Results are indicators, not forecasts.

## 1. NDVI

NDVI = (NIR - Red) / (NIR + Red), computed per pixel from Sentinel-2 L2A bands B08 (NIR) and B04 (Red).

- Scale and offset come from the scene metadata (newer scenes carry a +1000 offset), not from assumptions.
- Pixels are used only if they are inside the farm polygon, have data (not 0), and the scene
  classification layer (SCL) marks them as vegetation (4) or bare soil (5). Cloud, shadow, water and snow are ignored.
- Statistics (mean, min, max, standard deviation) are computed per pixel and then averaged.
  The mean of NDVI is not the NDVI of the mean reflectance.
- Scenes with more than 20 percent cloud over the whole tile are skipped; if all pixels are masked, the next older scene is tried.
- Grid: the farm bounding box is divided into 6 x 6 cells; each cell is the mean NDVI of its clear pixels, or null if it has none.
- Tested with hand-checkable arrays (known value 0.4, offset removal, cloud and outside-polygon masking, empty grid cells).

Limits: 10 m pixels, so a 0.45 ha farm has about 45 to 70 pixels; revisit about every 5 days; NDVI meaning depends on crop,
growth stage and soil, so early-season values can include weeds or stubble.

## 2. Crop growth stage

Crop age = today minus sowing date. The stage comes from a crop calendar (typical stage lengths in days, central India).
Example, wheat: germination 15, vegetative 40, flowering 25, grain filling 30, maturity 15 (total 125 days).
Assumed: stage lengths vary with variety, sowing date and weather. Tested with exact boundary days.

## 3. Crop health score (rule-based heuristic)

Score = earned points / available points x 100, over the factors that have data.

| Factor | Weight | Rule |
|---|---|---|
| NDVI level | 35 | latest NDVI divided by a typical NDVI for the current stage (shortfall only, capped at 1) |
| NDVI trend | 25 | 1 + change / 0.15 over the last two observations, clamped 0 to 1; not scored at maturity |
| Temperature | 20 | mean of the last 7 days' maximum: 30 C or below full, 38 C or above zero |
| Water | 20 | rain / ET0 over 7 days, rainfed farms only; irrigated farms are not scored because applied water is unknown |

Categories: 75 or more Healthy, 50 to 74 Moderate, below 50 Stressed. Missing data removes a factor; it is never guessed.
Assumed: expected NDVI per stage and all thresholds. The score is a transparent heuristic, not a calibrated model.

## 4. What-if simulation

Simplified FAO-56 and FAO-33 approach over the last 7 days of stored weather:

- Crop water need: ETc = Kc x ET0 (Kc depends on stage)
- Effective rain = 0.8 x rain (assumed share)
- Supply = effective rain + irrigation; actual use ETa = min(ETc, supply)
- Water yield loss (FAO-33): 1 - Ya/Ym = Ky x (1 - ETa/ETc), with stage-dependent Ky
- Heat loss: 4 percent per degree C of average maximum above 32 C, capped at 50 percent (assumed rule)
- Relative yield = (1 - water loss) x (1 - heat loss); the change compares scenario with baseline

Limits: no soil water storage, one 7-day window, assumed Kc, Ky and heat rule. The output is a relative index
(1.00 = no loss), not tonnes per hectare. The farmer enters irrigation because applied water is not recorded.
Tested with hand-calculated cases (for example, 20 percent less water in the vegetative stage gives a 6 percent loss).

## 5. Not built yet

- Yield model in tonnes per hectare: no public per-farm dataset exists. A prototype would use synthetic data and be labelled DEMO.
- Disease detection (leaf images, for example the PlantVillage dataset): lab-style images generalise poorly to field photos.
- Chatbot: the language model may only explain stored results and must never calculate them.