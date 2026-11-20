from fastapi import FastAPI, HTTPException

from app.ndvi.calculator import calculate_ndvi

app = FastAPI(title="KrishiMitra AI Service")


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