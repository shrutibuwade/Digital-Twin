import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

const HECTARES_PER_ACRE = 0.404686

function authHeaders() {
  return { Authorization: `Bearer ${localStorage.getItem('token')}` }
}

function StatCard({ title, icon, accent, value, line1, line2 }) {
  return (
    <div className={`flex h-full min-h-44 flex-col rounded-2xl border-t-4 bg-white p-5 shadow-sm ${accent}`}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-soil-600">{title}</p>
        <span className="text-2xl">{icon}</span>
      </div>
      <p className="mt-3 text-4xl font-bold text-soil-800">{value}</p>
      <div className="mt-auto pt-3">
        {line1 && <p className="text-sm text-soil-800">{line1}</p>}
        {line2 && <p className="text-xs text-soil-600">{line2}</p>}
      </div>
    </div>
  )
}

function ActionLink({ to, children }) {
  return (
    <Link
      to={to}
      className="rounded-lg border border-leaf-500 bg-white px-4 py-2 text-sm font-semibold text-leaf-700 hover:bg-leaf-50"
    >
      {children}
    </Link>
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
  const initial = email ? email[0].toUpperCase() : '?'

  const healthValue = health && health.score != null ? `${health.score}` : none
  const healthLine1 = health && health.score != null ? `${health.category} · ${health.stage} stage` : health?.note
  const ndviValue = ndvi ? Number(ndvi.ndviMean).toFixed(2) : none
  const ndviLine1 = ndvi ? `Observed ${ndvi.observationDate}` : 'No satellite data yet'
  const ndviLine2 = ndvi ? `${ndvi.pixelsUsed}/${ndvi.pixelsInFarm} pixels · not live` : null
  const temp = weather?.current?.temperature_2m
  const weatherValue = temp != null ? `${temp}°C` : none
  const weatherLine1 = weather?.current
    ? `Humidity ${weather.current.relative_humidity_2m}% · Wind ${weather.current.wind_speed_10m} km/h`
    : null
  const weatherLine2 = weather?.current ? `Open-Meteo · ${weather.current.time}` : null

  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-10 bg-leaf-700 text-white shadow">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <h1 className="text-2xl font-bold">
            digital-<span className="text-wheat-400">twin</span>
          </h1>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-leaf-100 sm:inline">{email}</span>
            <Link
              to="/profile"
              title="My profile"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-wheat-500 font-bold text-soil-800 hover:bg-wheat-400"
            >
              {initial}
            </Link>
            <button
              onClick={handleLogout}
              className="rounded-lg border border-white/40 px-3 py-1.5 text-sm font-semibold hover:bg-white/10"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-leaf-900">Your farm dashboard</h2>
            <p className="mt-1 text-soil-600">
              {farmsLoaded && farms.length === 0 && 'No farm added yet. Draw your first farm on the map.'}
              {farms.length > 0 && `${farms.length} farm${farms.length > 1 ? 's' : ''} · showing live data for the selected farm`}
            </p>
          </div>
          <Link
            to="/farms/new"
            className="rounded-lg bg-leaf-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-leaf-700"
          >
            + Add farm
          </Link>
        </section>

        {farms.length > 0 && selectedFarm && (
          <>
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <label className="text-sm font-medium text-soil-600">Farm</label>
                <select
                  className="rounded-lg border border-soil-600/40 bg-white px-3 py-2 text-sm font-semibold text-soil-800"
                  value={selectedId ?? ''}
                  onChange={(e) => setSelectedId(Number(e.target.value))}
                >
                  {farms.map((farm) => (
                    <option key={farm.id} value={farm.id}>{farm.name}</option>
                  ))}
                </select>
                <span className="text-sm text-soil-600">
                  {Number(selectedFarm.areaHectares).toFixed(2)} ha
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <ActionLink to={`/farms/${selectedFarm.id}`}>Farm details</ActionLink>
                <ActionLink to={`/farms/${selectedFarm.id}/twin`}>3D twin</ActionLink>
                <ActionLink to={`/farms/${selectedFarm.id}/simulate`}>What-if simulation</ActionLink>
              </div>
            </section>

            <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard title="Crop health" icon="🌱" accent="border-leaf-500"
                value={healthValue} line1={healthLine1} line2="Out of 100 · prototype heuristic" />
              <StatCard title="Latest NDVI" icon="🛰️" accent="border-wheat-500"
                value={ndviValue} line1={ndviLine1} line2={ndviLine2} />
              <StatCard title="Weather" icon="🌦️" accent="border-sky-500"
                value={weatherValue} line1={weatherLine1} line2={weatherLine2} />
              <StatCard title="Estimated yield" icon="🌾" accent="border-soil-600"
                value="—" line1="Not available yet" line2="Yield model not built yet" />
            </section>

            <section>
              <h3 className="mb-4 text-lg font-bold text-leaf-900">All farms</h3>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {farms.map((farm) => (
                  <Link
                    key={farm.id}
                    to={`/farms/${farm.id}`}
                    className={`flex flex-col rounded-2xl bg-white p-5 shadow-sm transition hover:shadow-md ${
                      farm.id === selectedId ? 'ring-2 ring-leaf-500' : ''
                    }`}
                  >
                    <p className="text-lg font-bold text-leaf-900">🌾 {farm.name}</p>
                    <p className="mt-1 text-sm text-soil-800">
                      {Number(farm.areaHectares).toFixed(2)} ha ·{' '}
                      {(Number(farm.areaHectares) / HECTARES_PER_ACRE).toFixed(2)} acres
                    </p>
                    <p className="mt-auto pt-3 text-xs text-soil-600">
                      {Number(farm.centroidLat).toFixed(4)}, {Number(farm.centroidLon).toFixed(4)}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}