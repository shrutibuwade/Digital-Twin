import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as THREE from 'three'

const EARTH_RADIUS_M = 6371008.8
const MAX_MARKERS = 4000
const MARKER_SPACING_M = 1.5
const NO_DATA_COLOUR = '#9e9e9e'

const NDVI_STOPS = [
   [0.4, '#d9534f'],
  [0.55, '#e6c229'],
  [0.65, '#7ac142'],
  [0.8, '#0b6b2e'],
]

function ndviColour(value) {
  if (value <= NDVI_STOPS[0][0]) return new THREE.Color(NDVI_STOPS[0][1])
  for (let i = 1; i < NDVI_STOPS.length; i++) {
    if (value <= NDVI_STOPS[i][0]) {
      const [v0, c0] = NDVI_STOPS[i - 1]
      const [v1, c1] = NDVI_STOPS[i]
      return new THREE.Color(c0).lerp(new THREE.Color(c1), (value - v0) / (v1 - v0))
    }
  }
  return new THREE.Color(NDVI_STOPS[NDVI_STOPS.length - 1][1])
}

function toLocalMetres(corners) {
  const centreLat = corners.reduce((s, c) => s + c[0], 0) / corners.length
  const centreLon = corners.reduce((s, c) => s + c[1], 0) / corners.length
  const rad = (d) => (d * Math.PI) / 180
  const points = corners.map(([lat, lon]) => ({
    x: rad(lon - centreLon) * EARTH_RADIUS_M * Math.cos(rad(centreLat)),
    z: -rad(lat - centreLat) * EARTH_RADIUS_M,
  }))
  const xs = points.map((p) => p.x)
  const zs = points.map((p) => p.z)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minZ = Math.min(...zs)
  const maxZ = Math.max(...zs)
  return { points, size: Math.max(maxX - minX, maxZ - minZ), bounds: { minX, maxX, minZ, maxZ } }
}

function insidePolygon(x, z, pts) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]
    const b = pts[j]
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}

function FarmShape({ points }) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, -p.z)))
    return new THREE.ShapeGeometry(shape)
  }, [points])

  const outline = useMemo(() => {
    const pts = [...points, points[0]].map((p) => new THREE.Vector3(p.x, 0.05, p.z))
    return new THREE.BufferGeometry().setFromPoints(pts)
  }, [points])

  return (
    <>
      <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <meshStandardMaterial color="#6b5a45" side={THREE.DoubleSide} />
      </mesh>
      <line geometry={outline}>
        <lineBasicMaterial color="#0b3d22" />
      </line>
    </>
  )
}

// grid: 2D array (rows north->south, cols west->east) over the bounding box, or null
function Plants({ points, bounds, grid, fallbackNdvi }) {
  const positions = useMemo(() => {
    let spacing = MARKER_SPACING_M
    const list = []
    for (let attempt = 0; attempt < 10; attempt++) {
      list.length = 0
      for (let x = bounds.minX; x <= bounds.maxX; x += spacing) {
        for (let z = bounds.minZ; z <= bounds.maxZ; z += spacing) {
          if (insidePolygon(x, z, points)) list.push([x, z])
        }
      }
      if (list.length <= MAX_MARKERS) break
      spacing *= 1.3
    }
    return list
  }, [points, bounds])

  const ref = useRef()
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D()
    const width = bounds.maxX - bounds.minX || 1
    const height = bounds.maxZ - bounds.minZ || 1
    const cells = grid ? grid.length : 0
    const neutral = new THREE.Color('#12703b')
    const grey = new THREE.Color(NO_DATA_COLOUR)

    positions.forEach(([x, z], i) => {
      dummy.position.set(x, 0.6, z)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)

      let colour
      if (grid) {
        const col = Math.min(cells - 1, Math.floor(((x - bounds.minX) / width) * cells))
        const row = Math.min(cells - 1, Math.floor(((z - bounds.minZ) / height) * cells))
        const value = grid[row]?.[col]
        colour = value == null ? grey : ndviColour(value)
      } else if (fallbackNdvi != null) {
        colour = ndviColour(fallbackNdvi)
      } else {
        colour = neutral
      }
      ref.current.setColorAt(i, colour)
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [positions, bounds, grid, fallbackNdvi])

  return (
    <instancedMesh ref={ref} args={[null, null, positions.length]} key={`${positions.length}-${grid ? 'g' : 'n'}`}>
      <coneGeometry args={[0.5, 1.2, 5]} />
      <meshStandardMaterial color="#ffffff" />
    </instancedMesh>
  )
}

export default function TwinPage() {
  const { farmId } = useParams()
  const navigate = useNavigate()
  const [farm, setFarm] = useState(null)
  const [message, setMessage] = useState('Loading...')
  const [ndviLatest, setNdviLatest] = useState(null)
  const [gridInfo, setGridInfo] = useState(null)
  const [busy, setBusy] = useState(false)
  const [gridMessage, setGridMessage] = useState('')

  useEffect(() => {
    async function load() {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
      try {
        const response = await fetch(`/api/farms/${farmId}`, { headers })
        if (response.status === 401) {
          localStorage.removeItem('token')
          navigate('/login')
          return
        }
        if (!response.ok) {
          setMessage('Farm not found.')
          return
        }
        const data = await response.json()
        const corners = [...data.boundary.matchAll(/\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]/g)].map(
          (m) => [parseFloat(m[1]), parseFloat(m[2])],
        )
        setFarm({ ...data, corners })

        try {
          const r = await fetch(`/api/farms/${farmId}/ndvi`, { headers })
          if (r.ok) {
            const list = await r.json()
            if (list.length > 0) setNdviLatest(list[list.length - 1])
          }
        } catch {
          // optional
        }
        try {
          const g = await fetch(`/api/farms/${farmId}/ndvi/grid`, { headers })
          if (g.ok) {
            const info = await g.json()
            if (info.gridJson) {
              setGridInfo({ ...info, grid: JSON.parse(info.gridJson) })
            }
          }
        } catch {
          // optional
        }
        setMessage('')
      } catch {
        setMessage('Cannot reach the server. Is Java running?')
      }
    }
    load()
  }, [farmId, navigate])

  async function refreshGrid() {
    setBusy(true)
    setGridMessage('Reading satellite pixels... up to a minute.')
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
      const response = await fetch(`/api/farms/${farmId}/ndvi/grid/refresh`, { method: 'POST', headers })
      const data = await response.json()
      if (response.ok && data.status === 'ok') {
        setGridInfo({ observationDate: data.observationDate, pixelsUsed: data.pixelsUsed, grid: data.grid })
        setGridMessage('')
      } else {
        setGridMessage(data.error || 'No clear satellite observation available.')
      }
    } catch {
      setGridMessage('Cannot reach the server.')
    }
    setBusy(false)
  }

  const local = useMemo(() => (farm ? toLocalMetres(farm.corners) : null), [farm])
  const camDistance = local ? Math.max(local.size * 1.3, 20) : 30

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between bg-leaf-700 px-6 py-4 text-white shadow">
        <h1 className="text-2xl font-bold">
          digital-<span className="text-wheat-400">twin</span>
        </h1>
        <Link to={`/farms/${farmId}`} className="text-sm text-leaf-100 underline">
          Back to farm
        </Link>
      </header>

      <main className="mx-auto max-w-4xl p-6">
        <h2 className="mb-1 text-2xl font-bold text-leaf-900">
          3D digital twin{farm ? `: ${farm.name}` : ''}
        </h2>
        <p className="mb-4 text-sm text-soil-600">
          Drag to rotate, scroll to zoom, right-drag to pan. Shape drawn to scale from your saved boundary.
        </p>
        {message && <p className="text-soil-600">{message}</p>}

        {local && (
          <>
            <div className="h-[60vh] overflow-hidden rounded-xl bg-sky-100 shadow">
              <Canvas camera={{ position: [camDistance, camDistance, camDistance], fov: 50 }}>
                <ambientLight intensity={0.7} />
                <directionalLight position={[20, 40, 10]} intensity={1.2} />
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[local.size * 4, local.size * 4]} />
                  <meshStandardMaterial color="#a67c52" />
                </mesh>
                <FarmShape points={local.points} />
                <Plants
                  points={local.points}
                  bounds={local.bounds}
                  grid={gridInfo ? gridInfo.grid : null}
                  fallbackNdvi={ndviLatest ? Number(ndviLatest.ndviMean) : null}
                />
                <OrbitControls maxPolarAngle={Math.PI / 2.1} />
              </Canvas>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <button
                onClick={refreshGrid}
                disabled={busy}
                className="rounded bg-leaf-600 px-4 py-2 text-sm font-semibold text-white hover:bg-leaf-700 disabled:opacity-50"
              >
                {busy ? 'Reading satellite...' : 'Load NDVI map from satellite'}
              </button>
              {gridMessage && <span className="text-sm text-soil-600">{gridMessage}</span>}
            </div>

            <p className="mt-2 text-sm text-soil-800">
              {gridInfo
                ? `Plant colour = NDVI of its 6 x 6 grid cell, observed ${gridInfo.observationDate} (latest clear satellite pass, not live). Grey = no clear pixels there.`
                : ndviLatest
                  ? `No NDVI map yet. Plants use the whole-farm average NDVI ${Number(ndviLatest.ndviMean).toFixed(2)} (observed ${ndviLatest.observationDate}).`
                  : 'No NDVI stored yet, so plants use a neutral green.'}
            </p>
            <p className="text-xs text-soil-600">
              Scale (stretched to show small differences; approximate): red ≤0.4, yellow 0.55, light green 0.65, dark green ≥0.8.
              Cells are about 10 to 30 m wide, so colours are coarse.
            </p>
            <p className="text-xs text-soil-600">
              Farm area {Number(farm.areaHectares).toFixed(2)} ha · about {local.size.toFixed(0)} m across.
              Visualization of stored data, not a surveyed model. Cones are a sample of at most 4000 markers.
            </p>
          </>
        )}
      </main>
    </div>
  )
}