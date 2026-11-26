from datetime import date, timedelta

import numpy as np
import rasterio
from pystac_client import Client
from rasterio.enums import Resampling
from rasterio.features import geometry_mask
from rasterio.warp import transform_geom
from rasterio.windows import Window, from_bounds

STAC_URL = "https://earth-search.aws.element84.com/v1"
MAX_SCENE_CLOUD = 20          # percent, whole-scene filter
LOOKBACK_DAYS = 60
CANDIDATE_SCENES = 8
# SCL classes we accept: 4 = vegetation, 5 = not vegetated (bare soil).
# Everything else (cloud, shadow, water, snow, nodata) is ignored.
VALID_SCL_CLASSES = [4, 5]
DEFAULT_SCALE = 0.0001


def corners_to_geojson(corners):
    """corners: [[lat, lon], ...] -> GeoJSON polygon (lon, lat order, closed)."""
    ring = [[lon, lat] for lat, lon in corners]
    ring.append(ring[0])
    return {"type": "Polygon", "coordinates": [ring]}


def band_scale_offset(item, asset_key):
    """Read scale/offset from the scene metadata instead of assuming them."""
    if item.properties.get("earthsearch:boa_offset_applied") is True:
        offset_already_removed = True
    else:
        offset_already_removed = False
    bands = item.assets[asset_key].extra_fields.get("raster:bands")
    scale, offset = DEFAULT_SCALE, 0.0
    if bands:
        scale = bands[0].get("scale", DEFAULT_SCALE)
        offset = bands[0].get("offset", 0.0)
    if offset_already_removed:
        offset = 0.0
    return scale, offset


def ndvi_from_arrays(red_dn, nir_dn, scl, inside, red_so, nir_so):
    """Pure calculation (no internet), so it can be unit tested.

    red_dn, nir_dn: raw digital numbers. scl: classification array.
    inside: True where the pixel belongs to the farm polygon.
    red_so, nir_so: (scale, offset) tuples.
    Returns (ndvi_values_array, pixels_in_polygon, pixels_used).
    """
    red = red_dn * red_so[0] + red_so[1]
    nir = nir_dn * nir_so[0] + nir_so[1]
    usable = inside & np.isin(scl, VALID_SCL_CLASSES) & (red_dn > 0) & (nir_dn > 0)
    denominator = nir + red
    usable &= denominator > 0
    ndvi = (nir[usable] - red[usable]) / denominator[usable]
    return ndvi, int(inside.sum()), int(usable.sum())


def _read_farm_arrays(item, geom_wgs84):
    with rasterio.open(item.assets["red"].href) as src:
        geom = transform_geom("EPSG:4326", src.crs, geom_wgs84)
        xs = [p[0] for p in geom["coordinates"][0]]
        ys = [p[1] for p in geom["coordinates"][0]]
        row0, col0 = src.index(min(xs), max(ys))
        row1, col1 = src.index(max(xs), min(ys))
        window = Window(col0, row0, col1 - col0 + 1, row1 - row0 + 1)
        red = src.read(1, window=window).astype("float64")
        transform = src.window_transform(window)
        bounds = src.window_bounds(window)

    with rasterio.open(item.assets["nir"].href) as src:
        nir = src.read(1, window=window).astype("float64")

    with rasterio.open(item.assets["scl"].href) as src:
        scl_window = from_bounds(*bounds, transform=src.transform)
        scl = src.read(1, window=scl_window, out_shape=red.shape,
                       resampling=Resampling.nearest)

    # all_touched=True: small farms have few pixels, so partly covered pixels count.
    inside = geometry_mask([geom], out_shape=red.shape, transform=transform,
                           all_touched=True, invert=True)
    return red, nir, scl, inside


def farm_ndvi(corners):
    """Latest clear observation for a farm polygon, or a reason why none exists."""
    geom = corners_to_geojson(corners)
    lons = [c[1] for c in corners]
    lats = [c[0] for c in corners]
    bbox = (min(lons), min(lats), max(lons), max(lats))

    end = date.today()
    start = end - timedelta(days=LOOKBACK_DAYS)
    client = Client.open(STAC_URL)
    search = client.search(
        collections=["sentinel-2-l2a"],
        bbox=bbox,
        datetime=f"{start}/{end}",
        query={"eo:cloud_cover": {"lt": MAX_SCENE_CLOUD}},
        sortby=[{"field": "properties.datetime", "direction": "desc"}],
        max_items=CANDIDATE_SCENES,
    )

    for item in search.items():
        red, nir, scl, inside = _read_farm_arrays(item, geom)
        ndvi, total_px, used_px = ndvi_from_arrays(
            red, nir, scl, inside,
            band_scale_offset(item, "red"), band_scale_offset(item, "nir"))
        if used_px == 0:
            continue  # all pixels cloudy/masked in this scene, try an older one
        return {
            "status": "ok",
            "source": "Sentinel-2 L2A (ESA), via Element 84 Earth Search",
            "sceneId": item.id,
            "observationDate": str(item.datetime.date()),
            "sceneCloudPercent": round(item.properties.get("eo:cloud_cover", 0), 2),
            "pixelsInFarm": total_px,
            "pixelsUsed": used_px,
            "ndviMean": round(float(ndvi.mean()), 4),
            "ndviMin": round(float(ndvi.min()), 4),
            "ndviMax": round(float(ndvi.max()), 4),
            "ndviStd": round(float(ndvi.std()), 4),
            "lowPixelWarning": used_px < 30,
            "note": "Latest clear observation, not live. 10 m pixels; small farms give rough values.",
        }

    return {"status": "no_clear_observation",
            "note": f"No usable clear Sentinel-2 observation in the last {LOOKBACK_DAYS} days."}

HISTORY_MAX_SCENES = 12


def _observation_from_item(item, geom):
    """NDVI summary for one scene, or None if no usable pixels."""
    red, nir, scl, inside = _read_farm_arrays(item, geom)
    ndvi, total_px, used_px = ndvi_from_arrays(
        red, nir, scl, inside,
        band_scale_offset(item, "red"), band_scale_offset(item, "nir"))
    if used_px == 0:
        return None
    return {
        "status": "ok",
        "source": "Sentinel-2 L2A (ESA), via Element 84 Earth Search",
        "sceneId": item.id,
        "observationDate": str(item.datetime.date()),
        "sceneCloudPercent": round(item.properties.get("eo:cloud_cover", 0), 2),
        "pixelsInFarm": total_px,
        "pixelsUsed": used_px,
        "ndviMean": round(float(ndvi.mean()), 4),
        "ndviMin": round(float(ndvi.min()), 4),
        "ndviMax": round(float(ndvi.max()), 4),
        "ndviStd": round(float(ndvi.std()), 4),
        "lowPixelWarning": used_px < 30,
    }


def farm_ndvi_history(corners, days=60):
    """One observation per clear scene over the last `days` days, newest first.

    Two tiles often cover the same date, so we keep one result per date.
    """
    geom = corners_to_geojson(corners)
    lons = [c[1] for c in corners]
    lats = [c[0] for c in corners]
    bbox = (min(lons), min(lats), max(lons), max(lats))

    end = date.today()
    start = end - timedelta(days=days)
    client = Client.open(STAC_URL)
    search = client.search(
        collections=["sentinel-2-l2a"],
        bbox=bbox,
        datetime=f"{start}/{end}",
        query={"eo:cloud_cover": {"lt": MAX_SCENE_CLOUD}},
        sortby=[{"field": "properties.datetime", "direction": "desc"}],
        max_items=HISTORY_MAX_SCENES * 2,
    )

    seen_dates = set()
    observations = []
    for item in search.items():
        day = str(item.datetime.date())
        if day in seen_dates:
            continue
        try:
            obs = _observation_from_item(item, geom)
        except Exception:
            continue  # skip a scene that cannot be read, keep the others
        if obs is None:
            continue
        seen_dates.add(day)
        observations.append(obs)
        if len(observations) >= HISTORY_MAX_SCENES:
            break
    return observations
GRID_CELLS = 6


def bin_to_grid(values, usable, cells=GRID_CELLS):
    """Average per-pixel NDVI into a cells x cells grid (pure function, testable).

    values: 2D array of per-pixel NDVI. usable: 2D bool array, True where the
    pixel is inside the farm and clear. Returns a list of rows (north to south,
    west to east); a cell with no usable pixels is None.
    """
    rows, cols = values.shape
    grid = []
    for r in range(cells):
        r0, r1 = (r * rows) // cells, ((r + 1) * rows) // cells
        row = []
        for c in range(cells):
            c0, c1 = (c * cols) // cells, ((c + 1) * cols) // cells
            block_ok = usable[r0:r1, c0:c1]
            if block_ok.size == 0 or not block_ok.any():
                row.append(None)
            else:
                row.append(round(float(values[r0:r1, c0:c1][block_ok].mean()), 4))
        grid.append(row)
    return grid


def farm_ndvi_grid(corners):
    """Latest clear observation as a coarse NDVI grid over the farm's bounding box."""
    geom = corners_to_geojson(corners)
    lons = [c[1] for c in corners]
    lats = [c[0] for c in corners]
    bbox = (min(lons), min(lats), max(lons), max(lats))

    end = date.today()
    start = end - timedelta(days=LOOKBACK_DAYS)
    client = Client.open(STAC_URL)
    search = client.search(
        collections=["sentinel-2-l2a"],
        bbox=bbox,
        datetime=f"{start}/{end}",
        query={"eo:cloud_cover": {"lt": MAX_SCENE_CLOUD}},
        sortby=[{"field": "properties.datetime", "direction": "desc"}],
        max_items=CANDIDATE_SCENES,
    )

    for item in search.items():
        red, nir, scl, inside = _read_farm_arrays(item, geom)
        red_so = band_scale_offset(item, "red")
        nir_so = band_scale_offset(item, "nir")
        red_r = red * red_so[0] + red_so[1]
        nir_r = nir * nir_so[0] + nir_so[1]
        denominator = nir_r + red_r
        usable = (inside & np.isin(scl, VALID_SCL_CLASSES)
                  & (red > 0) & (nir > 0) & (denominator > 0))
        if not usable.any():
            continue
        values = np.zeros(red.shape)
        values[usable] = (nir_r[usable] - red_r[usable]) / denominator[usable]
        return {
            "status": "ok",
            "observationDate": str(item.datetime.date()),
            "sceneId": item.id,
            "cells": GRID_CELLS,
            "grid": bin_to_grid(values, usable),
            "orientation": "rows run north to south, columns west to east, over the farm bounding box",
            "pixelsUsed": int(usable.sum()),
        }
    return {"status": "no_clear_observation"}