from app.ndvi.sentinel import farm_ndvi_history

corners = [[21.8685, 78.4910], [21.8685, 78.4920], [21.8694, 78.4920], [21.8694, 78.4910]]
for obs in farm_ndvi_history(corners, days=60):
    print(obs["observationDate"], obs["sceneCloudPercent"], obs["pixelsUsed"], obs["ndviMean"])