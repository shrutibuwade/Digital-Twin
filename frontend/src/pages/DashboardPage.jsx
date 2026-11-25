import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

const HECTARES_PER_ACRE = 0.404686

function authHeaders() {
  return { Authorization: `Bearer ${localStorage.getItem('token')}` }
}

function StatCard({ title, icon, style, value, line1, line2 }) {
  return (
    <div className={`rounded-xl border-l-4 p-4 shadow-sm ${style}`}>
      <div className="text-3xl">{icon}</div>
      <p className="mt-2 text-sm font-medium text-soil-600">{title}</p>
      <p className="text-2xl font-bold">{value}</p>
      {line1 && <p className="text-xs text-soil-800">{line1}</p>}
      {line2 && <p className="text-xs text-soil-600">{line2}</p>}
    </div>
  )
}

export default function DashboardPage() {
  const [email, setEmail] = useState('')
  const [farms, setFarms] = useState([])
  const [farmsLoaded, setFarmsLoaded] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [health, setHealth] = useState(null)
  const [ndvi, setNdvi] = useState(null)
  const [weather, setWeather] = useState(null)
  const [statsLoading, setStatsLoading] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    function handleExpired() {
      localStorage.removeItem('token')
      navigate('/login')
    }

    fetch('/api/me', { headers: authHeaders() })
      .then(async (response) => {
        if (response.ok) setEmail((await response.json()).email)
        else if (response.status === 401) handleExpired()
      })
      .catch(() => {})

    fetch('/api/farms', { headers: authHeaders() })
      .then(async (response) => {
        if (response.ok) {
          const list = await response.json()
          setFarms(list)
          setFarmsLoaded(true)
          if (list.length > 0) setSelectedId(list[0].id)
        } else if (response.status === 401) {
          handleExpired()
        }
      })
      .catch(() => {})
  }, [navigate])

  useEffect(() => {
    if (selectedId == null) return
    let cancelled = false
    setStatsLoading(true)
    setHealth(null)
    setNdvi(null)
    setWeather(null)

    async function get(path) {
      try {
        const response = await fetch(`/api/farms/${selectedId}/${path}`, { headers: authHeaders() })
        return response.ok ? await response.json() : null
      } catch {
        return null
      }
    }

    Promise.all([get('health'), get('ndvi'), get('weather')]).then(([h, n, w]) => {
      if (cancelled) return
      setHealth(h)
      setNdvi(Array.isArray(n) && n.length > 0 ? n[n.length - 1] : null)
      setWeather(w)
      setStatsLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [selectedId])

  function handleLogout() {
    localStorage.removeItem('token')
    navigate('/login')
  }

  const selectedFarm = farms.find((f) => f.id === selectedId)
  const none = statsLoading ? '...' : '—'

  const healthValue = health && health.score != null ? `${health.score}/100` : none
  const healthLine1 = health && health.score != null ? health.category : health?.note
  const ndviValue = ndvi ? Number(ndvi.ndviMean).toFixed(2) : none
  const ndviLine1 = ndvi ? `Observed ${ndvi.observationDate}` : 'No satellite data yet'
  const ndviLine2 = ndvi ? `${ndvi.pixelsUsed}/${ndvi.pixelsInFarm} pixels, not live` : null
  const temp = weather?.current?.temperature_2m
  const weatherValue = temp != null ? `${temp} °C` : none
  const weatherLine1 = weather?.current
    ? `Humidity ${weather.current.relative_humidity_2m}% · Wind ${weather.current.wind_speed_10m} km/h`
    : null
  const weatherLine2 = weather?.current ? `Open-Meteo, ${weather.current.time}` : null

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
          <>
            <div className="mb-3 flex items-center gap-3">
              <label className="text-sm font-medium text-soil-800">Showing farm:</label>
              <select
                className="rounded border border-soil-600 p-1 text-sm"
                value={selectedId ?? ''}
                onChange={(e) => setSelectedId(Number(e.target.value))}
              >
                {farms.map((farm) => (
                  <option key={farm.id} value={farm.id}>{farm.name}</option>
                ))}
              </select>
              {selectedFarm && (
                <Link to={`/farms/${selectedFarm.id}`} className="text-sm text-leaf-600 underline">
                  Open farm details
                </Link>
              )}
            </div>

            <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard title="Crop Health" icon="🌱" style="bg-leaf-100 border-leaf-500"
                value={healthValue} line1={healthLine1} line2="Prototype heuristic" />
              <StatCard title="Latest NDVI" icon="🛰️" style="bg-wheat-100 border-wheat-500"
                value={ndviValue} line1={ndviLine1} line2={ndviLine2} />
              <StatCard title="Weather" icon="🌦️" style="bg-sky-100 border-sky-500"
                value={weatherValue} line1={weatherLine1} line2={weatherLine2} />
              <StatCard title="Estimated Yield" icon="🌾" style="bg-soil-100 border-soil-600"
                value="—" line1="Not available yet" line2="Yield model not built yet" />
            </div>

            <h3 className="mb-3 text-lg font-bold text-leaf-900">All farms</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
          </>
        )}
      </main>
    </div>
  )
}