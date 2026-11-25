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

const fieldClass = 'mb-4 w-full rounded border border-soil-600 p-2'
const labelClass = 'mb-1 block text-sm font-medium text-soil-800'

export default function FarmDetailsPage() {
  const { farmId } = useParams()
  const navigate = useNavigate()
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

  const loadCrop = useCallback(async () => {
    const token = localStorage.getItem('token')
    try {
      const response = await fetch(`/api/farms/${farmId}/crop`, {
        headers: { Authorization: `Bearer ${token}` },
      })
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
    const token = localStorage.getItem('token')
    try {
      const response = await fetch(`/api/farms/${farmId}/weather`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        setWeather(await response.json())
      } else {
        setWeatherError('Weather is unavailable right now.')
      }
    } catch {
      setWeatherError('Cannot reach the server for weather.')
    }
  }, [farmId])

  const loadNdvi = useCallback(async () => {
    const token = localStorage.getItem('token')
    try {
      const response = await fetch(`/api/farms/${farmId}/ndvi`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) setNdviHistory(await response.json())
    } catch {
      setNdviMessage('Cannot reach the server for NDVI.')
    }
  }, [farmId])

  const loadHealth = useCallback(async () => {
    const token = localStorage.getItem('token')
    try {
      const response = await fetch(`/api/farms/${farmId}/health`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) setHealth(await response.json())
    } catch {
      // health is optional; the other sections still work
    }
  }, [farmId])

  async function refreshNdvi() {
    setNdviBusy(true)
    setNdviMessage('Reading satellite data... this can take up to a minute.')
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/farms/${farmId}/ndvi/refresh`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()
      if (response.ok && data.status === 'ok') {
        setNdviMessage('')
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

  async function loadNdviHistory() {
    setNdviBusy(true)
    setNdviMessage('Reading several satellite passes... this can take up to 3 minutes.')
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/farms/${farmId}/ndvi/backfill`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()
      if (response.ok) {
        setNdviMessage(`Loaded ${data.stored} observations.`)
        loadNdvi()
        loadHealth()
      } else {
        setNdviMessage(data.error || 'Satellite data is unavailable right now.')
      }
    } catch {
      setNdviMessage('Cannot reach the server.')
    }
    setNdviBusy(false)
  }

  useEffect(() => {
    loadCrop()
    loadWeather()
    loadNdvi()
    loadHealth()
  }, [loadCrop, loadWeather, loadNdvi, loadHealth])

  async function handleSave(event) {
    event.preventDefault()
    setMessage('Saving...')
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/farms/${farmId}/crop`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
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

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between bg-leaf-700 px-6 py-4 text-white shadow">
        <h1 className="text-2xl font-bold">
          Krishi<span className="text-wheat-400">Mitra</span>
        </h1>
        <Link to="/dashboard" className="text-sm text-leaf-100 underline">
          Back to dashboard
        </Link>
      </header>

      <main className="mx-auto max-w-xl p-6">
        <h2 className="mb-4 text-2xl font-bold text-leaf-900">Farm crop</h2>
                <Link to={`/farms/${farmId}/simulate`} className="mb-4 inline-block text-sm font-semibold text-leaf-600 underline">
          Open what-if simulation →
        </Link>

                <Link to={`/farms/${farmId}/twin`} className="mb-4 ml-4 inline-block text-sm font-semibold text-leaf-600 underline">
          Open 3D digital twin →
        </Link>

        {!loaded && !message && <p className="text-soil-600">Loading...</p>}

        {loaded && crop && !editing && (
          <div className="mb-4 rounded-xl border-l-4 border-leaf-500 bg-white p-5 shadow-sm">
            <p className="text-xl font-bold text-leaf-900">🌾 {crop.cropName}</p>
            <p className="mt-2 text-soil-800">
              Day {crop.ageDays} since sowing ({crop.sowingDate})
            </p>
            <p className="text-soil-800">
              Stage: <strong>{crop.stage}</strong> (day {crop.dayInStage} of {crop.stageLengthDays})
              {crop.pastMaturity && ' - past typical maturity'}
            </p>
            <p className="text-soil-800">Expected harvest: {crop.expectedHarvestDate}</p>
            <p className="text-soil-600">
              Soil: {crop.soilType} | Irrigation: {crop.irrigationType}
            </p>
            <p className="mt-2 text-xs text-soil-600">{crop.note}</p>
            <button
              onClick={() => setEditing(true)}
              className="mt-3 rounded bg-wheat-500 px-3 py-1 text-sm font-semibold text-soil-800 hover:bg-wheat-400"
            >
              Change crop
            </button>
          </div>
        )}

        {showForm && (
          <form onSubmit={handleSave} className="rounded-xl bg-white p-5 shadow-sm">
            <label className={labelClass}>Crop</label>
            <select className={fieldClass} value={cropType} onChange={(e) => setCropType(e.target.value)}>
              {CROPS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>

            <label className={labelClass}>Sowing date</label>
            <input
              type="date"
              className={fieldClass}
              value={sowingDate}
              max={today}
              onChange={(e) => setSowingDate(e.target.value)}
              required
            />

            <label className={labelClass}>Soil type</label>
            <select className={fieldClass} value={soilType} onChange={(e) => setSoilType(e.target.value)}>
              {SOILS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>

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

            <button
              type="submit"
              className="rounded bg-leaf-600 px-4 py-2 font-semibold text-white hover:bg-leaf-700"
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

        {health && health.score != null && (
          <div className="mb-4 mt-4 rounded-xl border-l-4 border-leaf-500 bg-leaf-100 p-5 shadow-sm">
            <p className="text-3xl font-bold">Crop health {health.score}/100</p>
            <p className="text-soil-800">
              Status: <strong>{health.category}</strong> · stage {health.stage}
            </p>
            <ul className="mt-2 text-sm text-soil-800">
              {health.factors.map((f) => (
                <li key={f.name}>
                  <strong>{f.name}</strong>:{' '}
                  {f.earned == null ? 'not scored' : `${f.earned.toFixed(1)} / ${f.weight}`} — {f.explanation}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-soil-600">{health.note}</p>
          </div>
        )}

        <h2 className="mb-3 mt-8 text-2xl font-bold text-leaf-900">Satellite NDVI</h2>
        {latestNdvi && (
          <div className="mb-4 rounded-xl border-l-4 border-wheat-500 bg-wheat-100 p-5 shadow-sm">
            <p className="text-3xl font-bold">NDVI {Number(latestNdvi.ndviMean).toFixed(2)}</p>
            <p className="text-soil-800">
              Observed on {latestNdvi.observationDate} (latest clear satellite pass, not live)
            </p>
            <p className="text-sm text-soil-600">
              Range {Number(latestNdvi.ndviMin).toFixed(2)} to {Number(latestNdvi.ndviMax).toFixed(2)} ·{' '}
              {latestNdvi.pixelsUsed} of {latestNdvi.pixelsInFarm} pixels used (10 m each)
            </p>
            <p className="mt-1 text-xs text-soil-600">
              Source: {latestNdvi.source}. NDVI meaning depends on crop, growth stage and soil.
            </p>
          </div>
        )}
        {ndviHistory.length > 1 && (
          <div className="mb-4 h-56 rounded-xl bg-white p-3 shadow-sm">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={ndviHistory.map((r) => ({ date: r.observationDate, ndvi: Number(r.ndviMean) }))}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis domain={[0, 1]} />
                <Tooltip />
                <Line type="monotone" dataKey="ndvi" stroke="#12703b" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        <button
          onClick={refreshNdvi}
          disabled={ndviBusy}
          className="rounded bg-leaf-600 px-4 py-2 text-sm font-semibold text-white hover:bg-leaf-700 disabled:opacity-50"
        >
          {ndviBusy ? 'Reading satellite...' : 'Refresh from satellite'}
        </button>
        <button
          onClick={loadNdviHistory}
          disabled={ndviBusy}
          className="ml-3 rounded bg-wheat-500 px-4 py-2 text-sm font-semibold text-soil-800 hover:bg-wheat-400 disabled:opacity-50"
        >
          Load history
        </button>
        {ndviMessage && <p className="mt-2 text-sm text-soil-600">{ndviMessage}</p>}

        <h2 className="mb-3 mt-8 text-2xl font-bold text-leaf-900">Weather</h2>
        {weatherError && <p className="text-sm text-soil-600">{weatherError}</p>}
        {weather && weather.current && (
          <div className="mb-4 rounded-xl border-l-4 border-sky-500 bg-sky-100 p-5 shadow-sm">
            <p className="text-3xl font-bold">{weather.current.temperature_2m} °C</p>
            <p className="text-soil-800">
              Humidity {weather.current.relative_humidity_2m}% · Wind {weather.current.wind_speed_10m} km/h ·
              Rain now {weather.current.precipitation} mm
            </p>
            <p className="mt-1 text-xs text-soil-600">
              Source: {weather.source} · reading time {weather.current.time}
            </p>
          </div>
        )}
        {weather && weather.daily && (
          <div className="overflow-x-auto rounded-xl bg-white p-3 shadow-sm">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-soil-600">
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
                    <td className="p-2 text-xs text-wheat-600">
                      {date > new Date().toLocaleDateString('en-CA') ? 'forecast' : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-soil-600">
              ET₀ = reference evapotranspiration (FAO-56), the water a reference crop can lose per day.
            </p>
          </div>
        )}

        {message && <p className="mt-4 text-sm text-soil-600">{message}</p>}
      </main>
    </div>
  )
}