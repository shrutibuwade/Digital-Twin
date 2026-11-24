const EARTH_RADIUS_M = 6371008.8
const SQUARE_METERS_PER_HECTARE = 10000
const HECTARES_PER_ACRE = 0.404686

// corners: [[lat, lon], [lat, lon], ...]. Returns area in hectares.
export function polygonAreaHectares(corners) {
  if (corners.length < 3) return 0

  const centreLat = corners.reduce((sum, c) => sum + c[0], 0) / corners.length
  const centreLon = corners.reduce((sum, c) => sum + c[1], 0) / corners.length
  const toRadians = (degrees) => (degrees * Math.PI) / 180

  // Convert each corner to metres east (x) and north (y) of the centre.
  const points = corners.map(([lat, lon]) => ({
    x: toRadians(lon - centreLon) * EARTH_RADIUS_M * Math.cos(toRadians(centreLat)),
    y: toRadians(lat - centreLat) * EARTH_RADIUS_M,
  }))

  // Shoelace formula
  let twiceArea = 0
  for (let i = 0; i < points.length; i++) {
    const next = points[(i + 1) % points.length]
    twiceArea += points[i].x * next.y - next.x * points[i].y
  }

  return Math.abs(twiceArea) / 2 / SQUARE_METERS_PER_HECTARE
}

export function hectaresToAcres(hectares) {
  return hectares / HECTARES_PER_ACRE
}