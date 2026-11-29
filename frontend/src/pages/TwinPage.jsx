import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Sky } from '@react-three/drei'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const EARTH_RADIUS_M = 6371008.8
const MAX_PLANTS = 5000
const PLANT_SPACING_M = 1.2
const NO_DATA_COLOUR = '#9e9e9e'
const NATURAL_COLOUR = '#74b13c'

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

// Deterministic random numbers, so the scene looks the same on every reload
function seededRandom(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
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
  const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }
  const size = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ)
  return { points, size, bounds }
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

function Field({ points }) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, -p.z)))
    return new THREE.ShapeGeometry(shape)
  }, [points])

  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
      <meshStandardMaterial color="#5a4030" roughness={1} side={THREE.DoubleSide} />
    </mesh>
  )
}

// Raised earth bund along each boundary edge
function Bunds({ points }) {
  return (
    <>
      {points.map((p, i) => {
        const q = points[(i + 1) % points.length]
        const dx = q.x - p.x
        const dz = q.z - p.z
        const length = Math.hypot(dx, dz)
        return (
          <mesh
            key={i}
            position={[(p.x + q.x) / 2, 0.12, (p.z + q.z) / 2]}
            rotation={[0, -Math.atan2(dz, dx), 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[length, 0.28, 0.6]} />
            <meshStandardMaterial color="#7b6246" roughness={1} />
          </mesh>
        )
      })}
    </>
  )
}

// Decoration only: trees around the field
function Trees({ points, bounds, size }) {
  const trees = useMemo(() => {
    const rand = seededRandom(7)
    const cx = (bounds.minX + bounds.maxX) / 2
    const cz = (bounds.minZ + bounds.maxZ) / 2
    const list = []
    let guard = 0
    while (list.length < 16 && guard < 300) {
      guard++
      const angle = rand() * Math.PI * 2
      const distance = size * (0.55 + rand() * 0.6)
      const x = cx + Math.cos(angle) * distance
      const z = cz + Math.sin(angle) * distance * 0.7
      if (insidePolygon(x, z, points)) continue
      list.push({ x, z, scale: 0.8 + rand() * 0.9, tint: rand() })
    }
    return list
  }, [points, bounds, size])

  return (
    <>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} scale={t.scale * 2.2}>
          <mesh position={[0, 1, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.22, 2, 6]} />
            <meshStandardMaterial color="#5b4636" />
          </mesh>
          <mesh position={[0, 2.8, 0]} castShadow>
            <icosahedronGeometry args={[1.3, 0]} />
            <meshStandardMaterial color={t.tint > 0.5 ? '#3f7d3a' : '#4d8a42'} flatShading />
          </mesh>
        </group>
      ))}
    </>
  )
}

// One wheat tuft = five thin blades merged into a single shape
function makeTuftGeometry() {
  const blades = []
  const rand = seededRandom(3)
  for (let i = 0; i < 5; i++) {
    const g = new THREE.ConeGeometry(0.045, 0.95, 4, 1)
    g.translate(0, 0.475, 0)
    const tilt = 0.12 + rand() * 0.28
    const angle = (i / 5) * Math.PI * 2 + rand() * 0.6
    const m = new THREE.Matrix4().makeRotationY(angle).multiply(new THREE.Matrix4().makeRotationX(tilt))
    g.applyMatrix4(m)
    blades.push(g)
  }
  return mergeGeometries(blades)
}

function Plants({ points, bounds, grid, fallbackNdvi, mode, heightFactor }) {
  const plants = useMemo(() => {
    const rand = seededRandom(11)
    let spacing = PLANT_SPACING_M
    let list = []
    for (let attempt = 0; attempt < 10; attempt++) {
      list = []
      for (let z = bounds.minZ; z <= bounds.maxZ; z += spacing) {
        for (let x = bounds.minX; x <= bounds.maxX; x += spacing) {
          const px = x + (rand() - 0.5) * spacing * 0.6
          const pz = z + (rand() - 0.5) * spacing * 0.4
          if (insidePolygon(px, pz, points)) {
            list.push({ x: px, z: pz, rot: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.4, shade: rand() })
          }
        }
      }
      if (list.length <= MAX_PLANTS) break
      spacing *= 1.25
    }
    return list
  }, [points, bounds])

  const geometry = useMemo(() => makeTuftGeometry(), [])
  const ref = useRef()

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D()
    const width = bounds.maxX - bounds.minX || 1
    const height = bounds.maxZ - bounds.minZ || 1
    const cells = grid ? grid.length : 0
    const grey = new THREE.Color(NO_DATA_COLOUR)
    const natural = new THREE.Color(NATURAL_COLOUR)
    const colour = new THREE.Color()

    plants.forEach((p, i) => {
      dummy.position.set(p.x, 0.05, p.z)
      dummy.rotation.set(0, p.rot, 0)
      const h = heightFactor * p.scale
      dummy.scale.set((0.7 + 0.3 * heightFactor) * p.scale, h, (0.7 + 0.3 * heightFactor) * p.scale)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)

      if (mode === 'natural') {
        colour.copy(natural)
      } else if (grid) {
        const col = Math.min(cells - 1, Math.floor(((p.x - bounds.minX) / width) * cells))
        const row = Math.min(cells - 1, Math.floor(((p.z - bounds.minZ) / height) * cells))
        const value = grid[row]?.[col]
        colour.copy(value == null ? grey : ndviColour(value))
      } else if (fallbackNdvi != null) {
        colour.copy(ndviColour(fallbackNdvi))
      } else {
        colour.copy(natural)
      }
      colour.offsetHSL(0, 0, (p.shade - 0.5) * 0.08)
      ref.current.setColorAt(i, colour)
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [plants, bounds, grid, fallbackNdvi, mode, heightFactor])

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, null, plants.length]}
      key={`${plants.length}-${grid ? 'g' : 'n'}`}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color="#ffffff" roughness={0.9} side={THREE.DoubleSide} />
    </instancedMesh>
  )
}

function Card({ title, children, className = '' }) {
  return (
    <section className={`rounded-2xl bg-white p-5 shadow-sm ${className}`}>
      {title && <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-soil-600">{title}</h3>}
      {children}
    </section>
  )
}

export default function TwinPage() {
  const { farmId } = useParams()
  const navigate = useNavigate()
  const [farm, setFarm] = useState(null)
  const [message, setMessage] = useState('Loading...')
  const [ndviLatest, setNdviLatest] = useState(null)
  const [gridInfo, setGridInfo] = useState(null)
  const [crop, setCrop] = useState(null)
  const [busy, setBusy] = useState(false)
  const [gridMessage, setGridMessage] = useState('')
  const [mode, setMode] = useState('ndvi')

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

        const optional = async (path) => {
          try {
            const r = await fetch(`/api/farms/${farmId}/${path}`, { headers })
            return r.ok ? await r.json() : null
          } catch {
            return null
          }
        }
        const [list, gridData, cropData] = await Promise.all([optional('ndvi'), optional('ndvi/grid'), optional('crop')])
        if (Array.isArray(list) && list.length > 0) setNdviLatest(list[list.length - 1])
        if (gridData && gridData.gridJson) setGridInfo({ ...gridData, grid: JSON.parse(gridData.gridJson) })
        if (cropData && cropData.cropType) setCrop(cropData)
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
        setGridMessage(data.error || data.note || 'No clear satellite observation available.')
      }
    } catch {
      setGridMessage('Cannot reach the server.')
    }
    setBusy(false)
  }

  const local = useMemo(() => (farm ? toLocalMetres(farm.corners) : null), [farm])
  // Visual only: plant height grows with real crop age (0.25 at sowing, full at about 100 days)
  const heightFactor = crop ? Math.min(1, 0.25 + (crop.ageDays / 100) * 0.75) : 0.7
  const gradient = `linear-gradient(to right, ${NDVI_STOPS.map(([, c]) => c).join(', ')})`

  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-10 bg-leaf-700 text-white shadow">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <h1 className="text-2xl font-bold">
            digital-<span className="text-wheat-400">twin</span>
          </h1>
          <Link
            to={`/farms/${farmId}`}
            className="rounded-lg border border-white/40 px-3 py-1.5 text-sm font-semibold hover:bg-white/10"
          >
            ← Farm details
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <section>
          <h2 className="text-3xl font-bold text-leaf-900">3D digital twin{farm ? `: ${farm.name}` : ''}</h2>
          <p className="mt-1 text-soil-600">Drag to rotate · scroll to zoom · right-drag to pan</p>
        </section>

        {message && <p className="rounded-lg bg-wheat-100 p-3 text-sm text-soil-800">{message}</p>}

        {local && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="h-[68vh] overflow-hidden rounded-2xl bg-sky-100 shadow-sm lg:col-span-2">
              <Canvas
                shadows
                camera={{ position: [local.size * 0.35, local.size * 0.3, local.size * 0.55], fov: 45, far: 3000 }}
              >
                <Sky sunPosition={[120, 45, 60]} turbidity={6} rayleigh={1.2} />
                <fog attach="fog" args={['#e4edf2', local.size * 1.2, local.size * 5]} />
                <hemisphereLight args={['#cfe8ff', '#6b5a45', 0.7]} />
                <directionalLight
                  position={[local.size * 0.6, local.size * 0.8, local.size * 0.3]}
                  intensity={1.9}
                  castShadow
                  shadow-mapSize={[2048, 2048]}
                  shadow-camera-left={-local.size}
                  shadow-camera-right={local.size}
                  shadow-camera-top={local.size}
                  shadow-camera-bottom={-local.size}
                  shadow-camera-near={1}
                  shadow-camera-far={local.size * 4}
                />
                <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                  <planeGeometry args={[local.size * 12, local.size * 12]} />
                  <meshStandardMaterial color="#9a8a5c" roughness={1} />
                </mesh>
                <Field points={local.points} />
                <Bunds points={local.points} />
                <Trees points={local.points} bounds={local.bounds} size={local.size} />
                <Plants
                  points={local.points}
                  bounds={local.bounds}
                  grid={gridInfo ? gridInfo.grid : null}
                  fallbackNdvi={ndviLatest ? Number(ndviLatest.ndviMean) : null}
                  mode={mode}
                  heightFactor={heightFactor}
                />
                <OrbitControls maxPolarAngle={Math.PI / 2.05} minDistance={5} maxDistance={local.size * 3} />
              </Canvas>
            </div>

            <div className="space-y-6">
              <Card title="View">
                <div className="flex rounded-lg bg-leaf-50 p-1 text-sm font-semibold">
                  <button
                    onClick={() => setMode('ndvi')}
                    className={`flex-1 rounded-md px-3 py-2 ${mode === 'ndvi' ? 'bg-leaf-600 text-white' : 'text-leaf-700'}`}
                  >
                    NDVI colours
                  </button>
                  <button
                    onClick={() => setMode('natural')}
                    className={`flex-1 rounded-md px-3 py-2 ${mode === 'natural' ? 'bg-leaf-600 text-white' : 'text-leaf-700'}`}
                  >
                    Natural look
                  </button>
                </div>
                {mode === 'ndvi' && (
                  <div className="mt-4">
                    <div className="h-3 rounded-full" style={{ background: gradient }} />
                    <div className="mt-1 flex justify-between text-xs text-soil-600">
                      <span>0.4 low</span>
                      <span>0.55</span>
                      <span>0.65</span>
                      <span>0.8 high</span>
                    </div>
                    <p className="mt-2 text-xs text-soil-600">
                      Scale stretched to show small differences; grey = no clear pixels.
                    </p>
                  </div>
                )}
              </Card>

              <Card title="Satellite data">
                {ndviLatest ? (
                  <>
                    <p className="text-4xl font-bold text-soil-800">{Number(ndviLatest.ndviMean).toFixed(2)}</p>
                    <p className="text-sm text-soil-800">
                      Observed {gridInfo ? gridInfo.observationDate : ndviLatest.observationDate}
                    </p>
                    <p className="text-xs text-soil-600">Latest clear satellite pass, not live</p>
                  </>
                ) : (
                  <p className="text-sm text-soil-600">No NDVI stored yet.</p>
                )}
                <p className="mt-3 text-xs text-soil-600">
                  {gridInfo
                    ? 'Each plant takes the colour of its 6 x 6 grid cell.'
                    : 'No NDVI map yet: plants use the whole-farm average.'}
                </p>
                <button
                  onClick={refreshGrid}
                  disabled={busy}
                  className="mt-3 w-full rounded-lg bg-leaf-600 px-4 py-2 text-sm font-semibold text-white hover:bg-leaf-700 disabled:opacity-50"
                >
                  {busy ? 'Reading satellite...' : 'Load NDVI map'}
                </button>
                {gridMessage && <p className="mt-2 text-xs text-soil-600">{gridMessage}</p>}
              </Card>

              <Card title="Farm">
                <div className="space-y-1 text-sm text-soil-800">
                  <p>
                    Area <strong>{Number(farm.areaHectares).toFixed(2)} ha</strong> · about {local.size.toFixed(0)} m across
                  </p>
                  {crop && (
                    <p>
                      Crop <strong>{crop.cropName}</strong> · day {crop.ageDays} · {crop.stage}
                    </p>
                  )}
                </div>
                <p className="mt-3 text-xs text-soil-600">
                  Real: boundary, NDVI colours, crop age (sets plant height). Decoration: trees, sky and surrounding
                  land. Plants are a sample of at most {MAX_PLANTS} tufts, not a count of real plants.
                </p>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}