def calculate_ndvi(nir: float, red: float) -> float:
    """Return NDVI = (NIR - Red) / (NIR + Red).

    nir and red are reflectance values (0 to 1). Raises ValueError for
    invalid input so we never silently return a wrong number.
    """
    if nir < 0 or red < 0:
        raise ValueError("Reflectance values cannot be negative")

    total = nir + red
    if total == 0:
        raise ValueError("NIR + Red cannot be zero (NDVI is undefined)")

    return (nir - red) / total