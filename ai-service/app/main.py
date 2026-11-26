import logging

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, field_validator

from app.ndvi.calculator import calculate_ndvi
from app.ndvi.sentinel import farm_ndvi, farm_ndvi_grid, farm_ndvi_history

logger = logging.getLogger("krishimitra.ai")

app = FastAPI(title="KrishiMitra AI Service")

MIN_CORNERS = 3
MAX_CORNERS = 500


class FarmRequest(BaseModel):
    corners: list[list[float]]  # [[lat, lon], ...]

    @field_validator("corners")
    @classmethod
    def check_corners(cls, corners):
        if not (MIN_CORNERS <= len(corners) <= MAX_CORNERS):
            raise ValueError("corners must contain 3 to 500 points")
        for point in corners:
            if len(point) != 2 or not (-90 <= point[0] <= 90) or not (-180 <= point[1] <= 180):
                raise ValueError("each corner must be [latitude, longitude]")
        return corners


@app.get("/health")
def health():
    return {"status": "UP", "service": "krishimitra-ai-service"}


@app.get("/ndvi")
def ndvi(nir: float, red: float):
    try:
        value = calculate_ndvi(nir=nir, red=red)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    return {"nir": nir, "red": red, "ndvi": round(value, 4)}


@app.post("/ndvi/farm")
def ndvi_farm(request: FarmRequest):
    try:
        result = farm_ndvi(request.corners)
    except Exception as error:
        logger.error("Sentinel-2 NDVI failed: %s", error)
        raise HTTPException(status_code=503, detail="Satellite data unavailable")
    logger.info("NDVI status=%s", result.get("status"))
    return result

@app.post("/ndvi/farm/history")
def ndvi_farm_history(request: FarmRequest):
    try:
        observations = farm_ndvi_history(request.corners, days=60)
    except Exception as error:
        logger.error("Sentinel-2 history failed: %s", error)
        raise HTTPException(status_code=503, detail="Satellite data unavailable")
    logger.info("NDVI history observations=%d", len(observations))
    return {"observations": observations}

@app.post("/ndvi/farm/grid")
def ndvi_farm_grid(request: FarmRequest):
    try:
        result = farm_ndvi_grid(request.corners)
    except Exception as error:
        logger.error("Sentinel-2 grid failed: %s", error)
        raise HTTPException(status_code=503, detail="Satellite data unavailable")
    logger.info("NDVI grid status=%s", result.get("status"))
    return result