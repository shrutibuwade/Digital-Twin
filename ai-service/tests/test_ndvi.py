import pytest

from app.ndvi.calculator import calculate_ndvi


def test_ndvi_example_from_project_plan():
    assert calculate_ndvi(nir=0.7, red=0.3) == pytest.approx(0.4)


def test_ndvi_bare_soil_is_near_zero():
    assert calculate_ndvi(nir=0.30, red=0.28) == pytest.approx(0.0345, abs=0.001)


def test_ndvi_zero_total_is_rejected():
    with pytest.raises(ValueError):
        calculate_ndvi(nir=0, red=0)


def test_ndvi_negative_input_is_rejected():
    with pytest.raises(ValueError):
        calculate_ndvi(nir=-0.1, red=0.3)