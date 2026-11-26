from app.ndvi.sentinel import farm_ndvi_grid

corners = [[21.8685, 78.4910], [21.8685, 78.4920], [21.8694, 78.4920], [21.8694, 78.4910]]
result = farm_ndvi_grid(corners)
print(result["observationDate"], result["pixelsUsed"])
for row in result["grid"]:
    print(row)