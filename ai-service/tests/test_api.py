import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_ndvi_endpoint_returns_value():
    response = client.get("/ndvi", params={"nir": 0.7, "red": 0.3})
    assert response.status_code == 200
    assert response.json()["ndvi"] == pytest.approx(0.4)


def test_ndvi_endpoint_rejects_bad_input():
    response = client.get("/ndvi", params={"nir": 0, "red": 0})
    assert response.status_code == 400

def test_ndvi_farm_rejects_too_few_corners():
    response = client.post("/ndvi/farm", json={"corners": [[21.0, 78.0], [21.1, 78.1]]})
    assert response.status_code == 422


def test_ndvi_farm_rejects_bad_latitude():
    response = client.post(
        "/ndvi/farm", json={"corners": [[95.0, 78.0], [21.0, 78.1], [21.1, 78.1]]})
    assert response.status_code == 422

def test_ndvi_history_rejects_too_few_corners():
    response = client.post("/ndvi/farm/history", json={"corners": [[21.0, 78.0]]})
    assert response.status_code == 422

def test_ndvi_grid_rejects_too_few_corners():
    response = client.post("/ndvi/farm/grid", json={"corners": [[21.0, 78.0]]})
    assert response.status_code == 422