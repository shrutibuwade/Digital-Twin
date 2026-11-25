import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Link, useParams } from 'react-router-dom'

export default function TwinPage() {
  const { farmId } = useParams()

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
        <h2 className="mb-1 text-2xl font-bold text-leaf-900">3D digital twin</h2>
        <p className="mb-4 text-sm text-soil-600">
          Drag to rotate, scroll to zoom, right-drag to pan. (Test scene for now.)
        </p>

        <div className="h-[60vh] overflow-hidden rounded-xl bg-sky-100 shadow">
          <Canvas camera={{ position: [30, 25, 30], fov: 50 }}>
            <ambientLight intensity={0.7} />
            <directionalLight position={[20, 40, 10]} intensity={1.2} />
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[60, 60]} />
              <meshStandardMaterial color="#8a5a3b" />
            </mesh>
            <mesh position={[0, 1, 0]}>
              <boxGeometry args={[2, 2, 2]} />
              <meshStandardMaterial color="#22a85a" />
            </mesh>
            <OrbitControls maxPolarAngle={Math.PI / 2.1} />
          </Canvas>
        </div>
      </main>
    </div>
  )
}