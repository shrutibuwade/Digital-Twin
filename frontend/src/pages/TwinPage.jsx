import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as THREE from 'three'

const EARTH_RADIUS_M = 6371008.8

// [[lat, lon], ...] -> [{x, z}] in metres east/south of the centre, plus bounds
function toLocalMetres(corners) {
  const centreLat = corners.reduce((s, c) => s + c[0], 0) / corners.length
  const centreLon = corners.reduce((s, c) => s + c[1], 0) / corners.length
  const rad = (d) => (d * Math.PI) / 180
  const points = corners.map(([lat, lon]) => ({
    x: rad(lon - centreLon) * EARTH_RADIUS_M * Math.cos(rad(centreLat)),
    z: -rad(lat - centreLat) * EARTH_RADIUS_M, // north is -z in three.js
  }))
  const xs = points.map((p) => p.x)
  const zs = points.map((p) => p.z)
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))
  return { points, size }
}

const MAX_MARKERS = 4000
const MARKER_SPACING_M = 1.5

function insidePolygon(x, z, pts) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]
    const b = pts[j]
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}

function Plants({ points }) {
  const positions = useMemo(() => {
    const xs = points.map((p) => p.x)
    const zs = points.map((p) => p.z)
    let spacing = MARKER_SPACING_M
    const list = []
    // widen spacing until the sample fits under the cap
    for (let attempt = 0; attempt < 10; attempt++) {
      list.length = 0
      for (let x = Math.min(...xs); x <= Math.max(...xs); x += spacing) {
        for (let z = Math.min(...zs); z <= Math.max(...zs); z += spacing) {
          if (insidePolygon(x, z, points)) list.push([x, z])
        }
      }
      if (list.length <= MAX_MARKERS) break
      spacing *= 1.3
    }
    return list
  }, [points])

  const ref = useRef()
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D()
    positions.forEach(([x, z], i) => {
      dummy.position.set(x, 0.3, z)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  }, [positions])

  return (
    <instancedMesh ref={ref} args={[null, null, positions.length]} key={positions.length}>
      <coneGeometry args={[0.25, 0.6, 5]} />
      <meshStandardMaterial color="#12703b" />
    </instancedMesh>
  )
}

function FarmShape({ points }) {
  const geometry = useMemo(() => {
    // Shape lives in the XY plane, so use (x, -z) and rotate flat afterwards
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
        <meshStandardMaterial color="#22a85a" side={THREE.DoubleSide} />
      </mesh>
      <line geometry={outline}>
        <lineBasicMaterial color="#0b3d22" />
      </line>
    </>
  )
}

export default function TwinPage() {
  const { farmId } = useParams()
  const navigate = useNavigate()
  const [farm, setFarm] = useState(null)
  const [message, setMessage] = useState('Loading...')

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch(`/api/farms/${farmId}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        })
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
        setMessage('')
      } catch {
        setMessage('Cannot reach the server. Is Java running?')
      }
    }
    load()
  }, [farmId, navigate])

  const local = useMemo(() => (farm ? toLocalMetres(farm.corners) : null), [farm])
  const camDistance = local ? Math.max(local.size * 1.3, 20) : 30

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between bg-leaf-700 px-6 py-4 text-white shadow">
        <h1 className="text-2xl font-bold">
          Krishi<span className="text-wheat-400">Mitra</span>
        </h1>
        <Link to={`/farms/${farmId}`} className="text-sm text-leaf-100 underline">
          Back to farm
        </Link>
      </header>

      <main className="mx-auto max-w-4xl p-6">
        <h2 className="mb-1 text-2xl font-bold text-leaf-900">3D digital twin{farm ? `: ${farm.name}` : ''}</h2>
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
                  <meshStandardMaterial color="#8a5a3b" />
                </mesh>
                <FarmShape points={local.points} />
                                <Plants points={local.points} />
                <OrbitControls maxPolarAngle={Math.PI / 2.1} />
              </Canvas>
            </div>
            <p className="mt-2 text-xs text-soil-600">
              Farm area {Number(farm.areaHectares).toFixed(2)} ha · about {local.size.toFixed(0)} m across.
              This is a visualization of stored data, not a surveyed model.
            </p>
                        <p className="text-xs text-soil-600">
              Real plant count would be far higher (wheat rows ~20 cm apart). Cones are a sample of at most 4000 markers.
            </p>
          </>
        )}
      </main>
    </div>
  )
}