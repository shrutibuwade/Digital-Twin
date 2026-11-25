from app.ndvi.sentinel import farm_ndvi

# Test polygon [lat, lon] around farm 1's area (about 100 m x 100 m)
corners = [[21.8685, 78.4910], [21.8685, 78.4920], [21.8694, 78.4920], [21.8694, 78.4910]]
print(farm_ndvi(corners))