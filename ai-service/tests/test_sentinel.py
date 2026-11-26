import numpy as np
import pytest

from app.ndvi.sentinel import corners_to_geojson, ndvi_from_arrays

SCALE_ONLY = (0.0001, 0.0)
WITH_OFFSET = (0.0001, -0.1)


def arrays(red, nir, scl, inside):
    return (np.array([red], dtype="float64"), np.array([nir], dtype="float64"),
            np.array([scl]), np.array([inside]))


def test_known_value_without_offset():
    red, nir, scl, inside = arrays([3000], [7000], [4], [True])
    ndvi, total, used = ndvi_from_arrays(red, nir, scl, inside, SCALE_ONLY, SCALE_ONLY)
    assert used == 1 and total == 1
    assert ndvi[0] == pytest.approx(0.4)   # (0.7 - 0.3) / (0.7 + 0.3)


def test_offset_is_removed():
    red, nir, scl, inside = arrays([4000], [8000], [4], [True])
    ndvi, _, _ = ndvi_from_arrays(red, nir, scl, inside, WITH_OFFSET, WITH_OFFSET)
    # reflectance: red 0.3, nir 0.7 -> 0.4
    assert ndvi[0] == pytest.approx(0.4)


def test_cloud_pixels_are_ignored():
    red, nir, scl, inside = arrays([3000, 3000], [7000, 7000], [4, 9], [True, True])
    _, total, used = ndvi_from_arrays(red, nir, scl, inside, SCALE_ONLY, SCALE_ONLY)
    assert total == 2 and used == 1        # class 9 = cloud (high probability)


def test_pixels_outside_polygon_are_ignored():
    red, nir, scl, inside = arrays([3000, 3000], [7000, 7000], [4, 4], [True, False])
    _, total, used = ndvi_from_arrays(red, nir, scl, inside, SCALE_ONLY, SCALE_ONLY)
    assert total == 1 and used == 1


def test_nodata_zero_pixels_are_ignored():
    red, nir, scl, inside = arrays([0, 3000], [0, 7000], [4, 4], [True, True])
    _, _, used = ndvi_from_arrays(red, nir, scl, inside, SCALE_ONLY, SCALE_ONLY)
    assert used == 1


def test_polygon_is_closed_and_lon_lat_order():
    geo = corners_to_geojson([[21.0, 78.0], [21.0, 78.1], [21.1, 78.1]])
    ring = geo["coordinates"][0]
    assert ring[0] == ring[-1]
    assert ring[0] == [78.0, 21.0]



from app.ndvi.sentinel import bin_to_grid


def test_grid_averages_and_marks_empty_cells():
    values = np.array([[0.2, 0.4], [0.6, 0.8]])
    usable = np.array([[True, True], [True, False]])
    grid = bin_to_grid(values, usable, cells=2)
    assert grid[0][0] == pytest.approx(0.2)
    assert grid[1][0] == pytest.approx(0.6)
    assert grid[1][1] is None