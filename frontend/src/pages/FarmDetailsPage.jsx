import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const CROPS = [
  ['wheat', 'Wheat'],
  ['gram', 'Gram (Chickpea)'],
  ['soybean', 'Soybean'],
  ['maize', 'Maize'],
  ['cotton', 'Cotton'],
]
const SOILS = [
  ['loamy', 'Loamy'],
  ['black_cotton', 'Black cotton soil'],
  ['clay', 'Clay'],
  ['sandy', 'Sandy'],
  ['red', 'Red soil'],
]
const IRRIGATION = [
  ['canal', 'Canal'],
  ['borewell', 'Borewell'],
  ['drip', 'Drip'],
  ['rainfed', 'Rainfed'],
]

const fieldClass = 'mb-4 w-full rounded-lg border border-soil-600/40 bg-white p-2.5 text-sm'
const labelClass = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-soil-600'

function Card({ title, accent = 'border-leaf-500', children, className = '' }) {
  return (
    <section className={`flex h-full flex-col rounded-2xl border-t-4 bg-white p-6 shadow-sm ${accent} ${className}`}>
      {title && <h3 className="mb-4 text-lg font-bold text-leaf-900">{title}</h3>}
      {children}
    </section>
  )
}

function Stat({ label, value }) {
  return (
    <div className="flex items-baseline justify-between border-b border-soil-100 py-2 text-sm last:border-b-0">
      <span className="text-soil-600">{label}</span>
      <span className="font-semibold text-soil-800">{value}</span>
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

export default function FarmDetailsPage() {
  const { farmId } = useParams()
  const navigate = useNavigate()
  const [farm, setFarm] = useState(null)
  const [crop, setCrop] = useState(null)
  const [loaded, setLoaded] = useState(false)
  const [editing, setEditing] = useState(false)
  const [cropType, setCropType] = useState('wheat')
  const [sowingDate, setSowingDate] = useState('')
  const [soilType, setSoilType] = useState('loamy')
  const [irrigationType, setIrrigationType] = useState('canal')
  const [message, setMessage] = useState('')
  const [weather, setWeather] = useState(null)
  const [weatherError, setWeatherError] = useState('')
  const [ndviHistory, setNdviHistory] = useState([])
  const [ndviMessage, setNdviMessage] = useState('')
  const [ndviBusy, setNdviBusy] = useState(false)
  const [health, setHealth] = useState(null)

  const today = new Date().toISOString().slice(0, 10)
  const authHeader = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` })

  const loadFarm = useCallback(async () => {
    try {
      const response = await fetch(`/api/farms/${farmId}`, { headers: authHeader() })
      if (response.ok) setFarm(await response.json())
    } catch {
      // the name is optional
    }
  }, [farmId])

  const loadCrop = useCallback(async () => {
    try {
      const response = await fetch(`/api/farms/${farmId}/crop`, { headers: authHeader() })
      if (response.status === 401) {
        localStorage.removeItem('token')
        navigate('/login')
        return
      }
      if (response.status === 404) {
        setMessage('Farm not found.')
        setLoaded(true)
        return
      }
      const data = await response.json()
      setCrop(data.cropType ? data : null)
      setLoaded(true)
    } catch {
      setMessage('Cannot reach the server. Is Java running?')
    }
  }, [farmId, navigate])

  const loadWeather = useCallback(async () => {
    try {
      const response = await fetch(`/api/farms/${farmId}/weather`, { headers: authHeader() })
      if (response.ok) setWeather(await response.json())
      else setWeatherError('Weather is unavailable right now.')
    } catch {
      setWeatherError('Cannot reach the server for weather.')
    }
  }, [farmId])

  const loadNdvi = useCallback(async () => {
    try {
      const response = await fetch(`/api/farms/${farmId}/ndvi`, { headers: authHeader() })
      if (response.ok) setNdviHistory(await response.json())
    } catch {
      setNdviMessage('Cannot reach the server for NDVI.')
    }
  }, [farmId])

  const loadHealth = useCallback(async () => {
    try {
      const response = await fetch(`/api/farms/${farmId}/health`, { headers: authHeader() })
      if (response.ok) setHealth(await response.json())
    } catch {
      // health is optional
    }
  }, [farmId])

  async function runNdvi(path, busyText, doneText) {
    setNdviBusy(true)
    setNdviMessage(busyText)
    try {
      const response = await fetch(`/api/farms/${farmId}/ndvi/${path}`, {
        method: 'POST',
        headers: authHeader(),
      })
      const data = await response.json()
      if (response.ok && (path === 'backfill' || data.status === 'ok')) {
        setNdviMessage(doneText ? doneText(data) : '')
        loadNdvi()
        loadHealth()
      } else if (response.ok) {
        setNdviMessage(data.note || 'No clear satellite observation available.')
      } else {
        setNdviMessage(data.error || 'Satellite data is unavailable right now.')
      }
    } catch {
      setNdviMessage('Cannot reach the server.')
    }
    setNdviBusy(false)
  }

  useEffect(() => {
    loadFarm()
    loadCrop()
    loadWeather()
    loadNdvi()
    loadHealth()
  }, [loadFarm, loadCrop, loadWeather, loadNdvi, loadHealth])

  async function handleSave(event) {
    event.preventDefault()
    setMessage('Saving...')
    try {
      const response = await fetch(`/api/farms/${farmId}/crop`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader() },
        body: JSON.stringify({ cropType, sowingDate, soilType, irrigationType }),
      })
      const data = await response.json()
      if (response.ok) {
        setMessage('')
        setEditing(false)
        loadCrop()
        loadHealth()
      } else {
        setMessage(data.error || 'Could not save the crop')
      }
    } catch {
      setMessage('Cannot reach the server. Is Java running?')
    }
  }

  const showForm = loaded && (editing || !crop)
  const latestNdvi = ndviHistory.length > 0 ? ndviHistory[ndviHistory.length - 1] : null
  const todayLocal = new Date().toLocaleDateString('en-CA')

  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-10 bg-leaf-700 text-white shadow">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <h1 className="text-2xl font-bold">
            digital-<span className="text-wheat-400">twin</span>
          </h1>
          <Link
            to="/dashboard"
            className="rounded-lg border border-white/40 px-3 py-1.5 text-sm font-semibold hover:bg-white/10"
          >
            ← Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-leaf-900">{farm ? farm.name : 'Farm'}</h2>
            <p className="mt-1 text-soil-600">
              {farm ? `${Number(farm.areaHectares).toFixed(2)} ha · ${Number(farm.centroidLat).toFixed(4)}, ${Number(farm.centroidLon).toFixed(4)}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ActionLink to={`/farms/${farmId}/twin`}>3D twin</ActionLink>
            <ActionLink to={`/farms/${farmId}/simulate`}>What-if simulation</ActionLink>
          </div>
        </section>

        {message && <p className="rounded-lg bg-wheat-100 p-3 text-sm text-soil-800">{message}</p>}

        {/* Crop and health */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Crop" accent="border-leaf-500">
            {!loaded && !message && <p className="text-soil-600">Loading...</p>}

            {loaded && crop && !editing && (
              <>
                <p className="text-2xl font-bold text-leaf-900">🌾 {crop.cropName}</p>
                <div className="mt-3">
                  <Stat label="Age" value={`Day ${crop.ageDays} (sown ${crop.sowingDate})`} />
                  <Stat
                    label="Stage"
                    value={`${crop.stage} · day ${crop.dayInStage} of ${crop.stageLengthDays}${crop.pastMaturity ? ' (past maturity)' : ''}`}
                  />
                  <Stat label="Expected harvest" value={crop.expectedHarvestDate} />
                  <Stat label="Soil" value={crop.soilType} />
                  <Stat label="Irrigation" value={crop.irrigationType} />
                </div>
                <p className="mt-3 text-xs text-soil-600">{crop.note}</p>
                <button
                  onClick={() => setEditing(true)}
                  className="mt-auto self-start rounded-lg bg-wheat-500 px-4 py-2 text-sm font-semibold text-soil-800 hover:bg-wheat-400"
                >
                  Change crop
                </button>
              </>
            )}

            {showForm && (
              <form onSubmit={handleSave}>
                <div className="grid gap-x-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>Crop</label>
                    <select className={fieldClass} value={cropType} onChange={(e) => setCropType(e.target.value)}>
                      {CROPS.map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Sowing date</label>
                    <input
                      type="date"
                      className={fieldClass}
                      value={sowingDate}
                      max={today}
                      onChange={(e) => setSowingDate(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Soil type</label>
                    <select className={fieldClass} value={soilType} onChange={(e) => setSoilType(e.target.value)}>
                      {SOILS.map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Irrigation</label>
                    <select
                      className={fieldClass}
                      value={irrigationType}
                      onChange={(e) => setIrrigationType(e.target.value)}
                    >
                      {IRRIGATION.map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-leaf-600 px-5 py-2 text-sm font-semibold text-white hover:bg-leaf-700"
                >
                  Save crop
                </button>
                {crop && (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="ml-3 text-sm text-soil-600 underline"
                  >
                    Cancel
                  </button>
                )}
              </form>
            )}
          </Card>

          <Card title="Crop health" accent="border-leaf-500">
            {health && health.score != null ? (
              <>
                <div className="flex items-end gap-3">
                  <p className="text-5xl font-bold text-soil-800">{health.score}</p>
                  <p className="pb-1 text-soil-600">/ 100 · <strong className="text-leaf-700">{health.category}</strong></p>
                </div>
                <ul className="mt-4 space-y-2 text-sm text-soil-800">
                  {health.factors.map((f) => (
                    <li key={f.name} className="rounded-lg bg-leaf-50 p-2.5">
                      <div className="flex justify-between font-semibold">
                        <span>{f.name}</span>
                        <span>{f.earned == null ? 'not scored' : `${f.earned.toFixed(1)} / ${f.weight}`}</span>
                      </div>
                      <p className="text-xs text-soil-600">{f.explanation}</p>
                    </li>
                  ))}
                </ul>
                <p className="mt-auto pt-3 text-xs text-soil-600">{health.note}</p>
              </>
            ) : (
              <p className="text-soil-600">{health?.note || 'Set a crop to see a health score.'}</p>
            )}
          </Card>
        </div>

        {/* NDVI */}
        <Card title="Satellite NDVI" accent="border-wheat-500">
          <div className="grid gap-6 lg:grid-cols-3">
            <div>
              {latestNdvi ? (
                <>
                  <p className="text-5xl font-bold text-soil-800">{Number(latestNdvi.ndviMean).toFixed(2)}</p>
                  <p className="mt-1 text-sm text-soil-800">Observed {latestNdvi.observationDate}</p>
                  <p className="text-xs text-soil-600">Latest clear satellite pass, not live</p>
                  <div className="mt-3">
                    <Stat
                      label="Range"
                      value={`${Number(latestNdvi.ndviMin).toFixed(2)} – ${Number(latestNdvi.ndviMax).toFixed(2)}`}
                    />
                    <Stat label="Pixels used" value={`${latestNdvi.pixelsUsed} / ${latestNdvi.pixelsInFarm}`} />
                    <Stat label="Cloud (scene)" value={`${Number(latestNdvi.sceneCloudPct).toFixed(1)}%`} />
                  </div>
                </>
              ) : (
                <p className="text-soil-600">No NDVI stored yet. Use the buttons below.</p>
              )}
            </div>
            <div className="h-64 lg:col-span-2">
              {ndviHistory.length > 1 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={ndviHistory.map((r) => ({ date: r.observationDate, ndvi: Number(r.ndviMean) }))}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 1]} />
                    <Tooltip />
                    <Line type="monotone" dataKey="ndvi" stroke="#12703b" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-xl bg-wheat-100 text-sm text-soil-600">
                  A trend chart appears after two or more observations. Click “Load history”.
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              onClick={() => runNdvi('refresh', 'Reading satellite data... up to a minute.')}
              disabled={ndviBusy}
              className="rounded-lg bg-leaf-600 px-4 py-2 text-sm font-semibold text-white hover:bg-leaf-700 disabled:opacity-50"
            >
              {ndviBusy ? 'Reading satellite...' : 'Refresh from satellite'}
            </button>
            <button
              onClick={() =>
                runNdvi('backfill', 'Reading several satellite passes... up to 3 minutes.', (d) => `Loaded ${d.stored} observations.`)
              }
              disabled={ndviBusy}
              className="rounded-lg bg-wheat-500 px-4 py-2 text-sm font-semibold text-soil-800 hover:bg-wheat-400 disabled:opacity-50"
            >
              Load history
            </button>
            {ndviMessage && <span className="text-sm text-soil-600">{ndviMessage}</span>}
          </div>
          <p className="mt-3 text-xs text-soil-600">
            Source: Sentinel-2 L2A. NDVI meaning depends on crop, growth stage and soil.
          </p>
        </Card>

        {/* Weather */}
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Weather now" accent="border-sky-500">
            {weatherError && <p className="text-sm text-soil-600">{weatherError}</p>}
            {weather && weather.current ? (
              <>
                <p className="text-5xl font-bold text-soil-800">{weather.current.temperature_2m}°C</p>
                <div className="mt-3">
                  <Stat label="Humidity" value={`${weather.current.relative_humidity_2m}%`} />
                  <Stat label="Wind" value={`${weather.current.wind_speed_10m} km/h`} />
                  <Stat label="Rain now" value={`${weather.current.precipitation} mm`} />
                </div>
                <p className="mt-auto pt-3 text-xs text-soil-600">
                  {weather.source} · {weather.current.time}
                </p>
              </>
            ) : (
              !weatherError && <p className="text-soil-600">Loading...</p>
            )}
          </Card>

          <Card title="Daily weather" accent="border-sky-500" className="lg:col-span-2">
            {weather && weather.daily && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-xs uppercase text-soil-600">
                      <th className="p-2">Date</th>
                      <th className="p-2">Max °C</th>
                      <th className="p-2">Min °C</th>
                      <th className="p-2">Rain mm</th>
                      <th className="p-2">ET₀ mm</th>
                      <th className="p-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {weather.daily.time.map((date, i) => (
                      <tr key={date} className="border-t border-soil-100">
                        <td className="p-2">{date}</td>
                        <td className="p-2">{weather.daily.temperature_2m_max[i]}</td>
                        <td className="p-2">{weather.daily.temperature_2m_min[i]}</td>
                        <td className="p-2">{weather.daily.precipitation_sum[i]}</td>
                        <td className="p-2">{weather.daily.et0_fao_evapotranspiration[i]}</td>
                        <td className="p-2 text-xs font-semibold text-wheat-600">
                          {date > todayLocal ? 'forecast' : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-xs text-soil-600">
                  ET₀ = FAO-56 reference evapotranspiration, the water a reference crop can lose per day.
                </p>
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  )
}