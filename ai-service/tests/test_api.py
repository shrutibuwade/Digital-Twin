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