import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

const cards = [
  { title: 'Crop Health', icon: '🌱', style: 'bg-leaf-100 border-leaf-500' },
  { title: 'Latest NDVI', icon: '🛰️', style: 'bg-wheat-100 border-wheat-500' },
  { title: 'Weather', icon: '🌦️', style: 'bg-sky-100 border-sky-500' },
  { title: 'Estimated Yield', icon: '🌾', style: 'bg-soil-100 border-soil-600' },
]

const HECTARES_PER_ACRE = 0.404686

export default function DashboardPage() {
  const [email, setEmail] = useState('')
  const [farms, setFarms] = useState([])
  const [farmsLoaded, setFarmsLoaded] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const token = localStorage.getItem('token')
    const headers = { Authorization: `Bearer ${token}` }

    function handleExpired() {
      localStorage.removeItem('token')
      navigate('/login')
    }

    fetch('/api/me', { headers })
      .then(async (response) => {
        if (response.ok) {
          const data = await response.json()
          setEmail(data.email)
        } else if (response.status === 401) {
          handleExpired()
        }
      })
      .catch(() => {})

    fetch('/api/farms', { headers })
      .then(async (response) => {
        if (response.ok) {
          setFarms(await response.json())
          setFarmsLoaded(true)
        } else if (response.status === 401) {
          handleExpired()
        }
      })
      .catch(() => {})
  }, [navigate])

  function handleLogout() {
    localStorage.removeItem('token')
    navigate('/login')
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between bg-leaf-700 px-6 py-4 text-white shadow">
        <h1 className="text-2xl font-bold">
          Krishi<span className="text-wheat-400">Mitra</span>
        </h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-leaf-100">{email}</span>
          <button
            onClick={handleLogout}
            className="rounded bg-wheat-500 px-3 py-1 text-sm font-semibold text-soil-800 hover:bg-wheat-400"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-leaf-900">Your farm dashboard</h2>
            <p className="text-soil-600">
              {farmsLoaded && farms.length === 0 && 'No farm added yet.'}
              {farms.length > 0 && `You have ${farms.length} farm${farms.length > 1 ? 's' : ''}.`}
            </p>
          </div>
          <Link
            to="/farms/new"
            className="rounded bg-leaf-600 px-4 py-2 text-sm font-semibold text-white hover:bg-leaf-700"
          >
            + Add farm
          </Link>
        </div>

        {farms.length > 0 && (
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {farms.map((farm) => (
                            <Link
                key={farm.id}
                to={`/farms/${farm.id}`}
                className="block rounded-xl border-l-4 border-leaf-500 bg-white p-4 shadow-sm hover:shadow-md"
              >
                <p className="text-lg font-bold text-leaf-900">🌾 {farm.name}</p>
                <p className="text-sm text-soil-600">
                  {Number(farm.areaHectares).toFixed(2)} hectares (
                  {(Number(farm.areaHectares) / HECTARES_PER_ACRE).toFixed(2)} acres)
                </p>
                <p className="mt-1 text-xs text-soil-600">
                  Location: {Number(farm.centroidLat).toFixed(4)}, {Number(farm.centroidLon).toFixed(4)}
                </p>
               </Link>        
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => (
            <div
              key={card.title}
              className={`rounded-xl border-l-4 p-4 shadow-sm ${card.style}`}
            >
              <div className="text-3xl">{card.icon}</div>
              <p className="mt-2 text-sm font-medium text-soil-600">{card.title}</p>
              <p className="text-2xl font-bold">—</p>
              <p className="text-xs text-soil-600">No data yet</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}