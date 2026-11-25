import numpy as np
import rasterio
from pystac_client import Client
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds

from app.ndvi.calculator import calculate_ndvi  # existing tested function (used for the check below)

STAC_URL = "https://earth-search.aws.element84.com/v1"
MAX_CLOUD = 20

# Test farm: bounding box around farm 1 (lon_min, lat_min, lon_max, lat_max)
BBOX = (78.4905, 21.8680, 78.4930, 21.8700)


def find_latest_clear_scene():
    client = Client.open(STAC_URL)
    search = client.search(
        collections=["sentinel-2-l2a"],
        bbox=BBOX,
        datetime="2026-09-25/2026-11-25",
        query={"eo:cloud_cover": {"lt": MAX_CLOUD}},
        sortby=[{"field": "properties.datetime", "direction": "desc"}],
        max_items=5,
    )
    items = list(search.items())
    return items[0] if items else None


def read_band(href):
    with rasterio.open(href) as src:
        left, bottom, right, top = transform_bounds("EPSG:4326", src.crs, *BBOX)
        window = from_bounds(left, bottom, right, top, src.transform)
        data = src.read(1, window=window).astype("float64")
    return data


def main():
    item = find_latest_clear_scene()
    if item is None:
        print("No clear scene found")
        return
    print("Scene:", item.id, "| date:", item.datetime.date(), "| cloud:", item.properties["eo:cloud_cover"])

    red = read_band(item.assets["red"].href)
    nir = read_band(item.assets["nir"].href)
    print("Pixels read:", red.shape)

    # Sentinel-2 L2A stores reflectance x 10000 (with a +1000 offset for newer scenes).
    # NDVI is computed from the raw digital numbers after removing nodata (0).
    valid = (red > 0) & (nir > 0)
    ndvi = (nir[valid] - red[valid]) / (nir[valid] + red[valid])

    print("Valid pixels:", int(valid.sum()))
    print("NDVI mean: %.3f  min: %.3f  max: %.3f" % (ndvi.mean(), ndvi.min(), ndvi.max()))
    print("Check with tested function:", round(calculate_ndvi(float(nir[valid].mean()), float(red[valid].mean())), 3))


main()