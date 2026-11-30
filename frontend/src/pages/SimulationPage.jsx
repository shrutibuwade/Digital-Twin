import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const DEFAULTS = { tempChange: 0, rainChange: 0, baselineIrrigation: 20, irrigation: 20 }

const PRESETS = [
  { label: 'Irrigation −20%', apply: (s) => ({ ...s, irrigation: Math.round(s.baselineIrrigation * 0.8) }) },
  { label: 'Rainfall −30%', apply: (s) => ({ ...s, rainChange: -30 }) },
  { label: 'Temperature +3 °C', apply: (s) => ({ ...s, tempChange: 3 }) },
  { label: 'Hot and dry', apply: (s) => ({ ...s, tempChange: 5, rainChange: -50 }) },
]

function Card({ title, children, accent = 'border-leaf-500' }) {
  return (
    <section className={`rounded-2xl border-t-4 bg-white p-6 shadow-sm ${accent}`}>
      {title && <h3 className="mb-4 text-lg font-bold text-leaf-900">{title}</h3>}
      {children}
    </section>
  )
}

function Slider({ label, value, min, max, step, unit, onChange }) {
  return (
    <div className="mb-5">
      <div className="mb-1 flex justify-between text-sm">
        <label className="font-medium text-soil-800">{label}</label>
        <span className="font-bold text-leaf-700">
          {value > 0 && min < 0 ? '+' : ''}{value} {unit}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-leaf-600" />
      <div className="flex justify-between text-xs text-soil-600">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  )
}

function Row({ label, baseline, scenario, digits = 2, hint }) {
  const diff = Number(scenario) - Number(baseline)
  return (
    <tr className="border-t border-soil-100">
      <td className="p-2">
        {label}
        {hint && <span className="block text-xs text-soil-600">{hint}</span>}
      </td>
      <td className="p-2">{Number(baseline).toFixed(digits)}</td>
      <td className="p-2 font-semibold">{Number(scenario).toFixed(digits)}</td>
      <td className={`p-2 text-xs ${Math.abs(diff) < 0.005 ? 'text-soil-600' : 'text-wheat-600'}`}>
        {Math.abs(diff) < 0.005 ? '—' : `${diff > 0 ? '+' : ''}${diff.toFixed(digits)}`}
      </td>
    </tr>
  )
}

function verdict(change) {
  const abs = Math.abs(change)
  if (abs < 0.5) return { text: 'Almost no change in yield index', colour: 'text-leaf-700' }
  if (change > 0) return { text: `About ${abs}% higher yield index`, colour: 'text-leaf-700' }
  if (abs < 5) return { text: `Small drop: about ${abs}% lower yield index`, colour: 'text-wheat-600' }
  if (abs < 15) return { text: `Noticeable drop: about ${abs}% lower yield index`, colour: 'text-wheat-600' }
  return { text: `Large drop: about ${abs}% lower yield index`, colour: 'text-red-700' }
}

export default function SimulationPage() {
  const { farmId } = useParams()
  const navigate = useNavigate()
  const [farm, setFarm] = useState(null)
  const [settings, setSettings] = useState(DEFAULTS)
  const [result, setResult] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const authHeader = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` })

  useEffect(() => {
    fetch(`/api/farms/${farmId}`, { headers: authHeader() })
      .then(async (r) => {
        if (r.status === 401) {
          localStorage.removeItem('token')
          navigate('/login')
        } else if (r.ok) setFarm(await r.json())
      })
      .catch(() => {})
  }, [farmId, navigate])

  function change(field, value) {
    setSettings((s) => ({ ...s, [field]: value }))
  }

  async function run(current = settings) {
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch(`/api/farms/${farmId}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader() },
        body: JSON.stringify({
          tempChangeC: current.tempChange,
          rainChangePercent: current.rainChange,
          baselineIrrigationMm: current.baselineIrrigation,
          irrigationMm: current.irrigation,
        }),
      })
      if (response.status === 401) {
        localStorage.removeItem('token')
        navigate('/login')
        return
      }
      const data = await response.json()
      if (response.ok) setResult(data)
      else setMessage(data.error || 'Simulation failed')
    } catch {
      setMessage('Cannot reach the server. Is Java running?')
    }
    setBusy(false)
  }

  function applyPreset(preset) {
    const next = preset.apply({ ...DEFAULTS, baselineIrrigation: settings.baselineIrrigation, irrigation: settings.baselineIrrigation })
    setSettings(next)
    run(next)
  }

  function reset() {
    setSettings(DEFAULTS)
    setResult(null)
    setMessage('')
  }

  const chartData = result
    ? [
        { name: 'Relative yield', Baseline: +result.baseline.relativeYield.toFixed(3), Scenario: +result.scenario.relativeYield.toFixed(3) },
        { name: 'Water ratio', Baseline: +result.baseline.waterRatio.toFixed(3), Scenario: +result.scenario.waterRatio.toFixed(3) },
      ]
    : []
  const v = result ? verdict(result.yieldChangePercent) : null

  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-10 bg-leaf-700 text-white shadow">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <h1 className="text-2xl font-bold">
            digital-<span className="text-wheat-400">twin</span>
          </h1>
          <Link to={`/farms/${farmId}`}
            className="rounded-lg border border-white/40 px-3 py-1.5 text-sm font-semibold hover:bg-white/10">
            ← Farm details
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <section>
          <h2 className="text-3xl font-bold text-leaf-900">What-if simulation{farm ? `: ${farm.name}` : ''}</h2>
          <p className="mt-1 text-soil-600">
            Compares this farm&apos;s real last 7 days of weather with a changed version of the same week.
          </p>
        </section>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-2">
            <Card title="Quick scenarios">
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button key={p.label} onClick={() => applyPreset(p)} disabled={busy}
                    className="rounded-full border border-leaf-500 bg-white px-4 py-1.5 text-sm font-semibold text-leaf-700 hover:bg-leaf-50 disabled:opacity-50">
                    {p.label}
                  </button>
                ))}
              </div>
            </Card>

            <Card title="Change the conditions" accent="border-wheat-500">
              <Slider label="Temperature change" value={settings.tempChange} min={-5} max={10} step={0.5}
                unit="°C" onChange={(x) => change('tempChange', x)} />
              <Slider label="Rainfall change" value={settings.rainChange} min={-100} max={100} step={5}
                unit="%" onChange={(x) => change('rainChange', x)} />
              <Slider label="Irrigation you apply now (per week)" value={settings.baselineIrrigation}
                min={0} max={100} step={1} unit="mm" onChange={(x) => change('baselineIrrigation', x)} />
              <Slider label="Irrigation in the scenario (per week)" value={settings.irrigation}
                min={0} max={100} step={1} unit="mm" onChange={(x) => change('irrigation', x)} />
              <div className="flex items-center gap-3">
                <button onClick={() => run()} disabled={busy}
                  className="rounded-lg bg-leaf-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-leaf-700 disabled:opacity-50">
                  {busy ? 'Running...' : 'Run simulation'}
                </button>
                <button onClick={reset} className="text-sm text-soil-600 underline">Reset</button>
              </div>
              {message && <p className="mt-3 text-sm text-red-700">{message}</p>}
              <p className="mt-3 text-xs text-soil-600">
                Irrigation is entered by you because the app does not measure the water applied.
                10 mm = 100,000 litres per hectare.
              </p>
            </Card>
          </div>

          <div className="space-y-6 lg:col-span-3">
            {!result && (
              <Card title="Result">
                <p className="text-soil-600">
                  Pick a quick scenario or move the sliders, then click <strong>Run simulation</strong>.
                </p>
              </Card>
            )}

            {result && (
              <>
                <Card title="Result" accent="border-wheat-500">
                  <p className="text-5xl font-bold text-soil-800">
                    {result.yieldChangePercent > 0 ? '+' : ''}{result.yieldChangePercent}%
                  </p>
                  <p className={`mt-1 text-lg font-semibold ${v.colour}`}>{v.text}</p>
                  <p className="mt-2 text-sm text-soil-800">
                    Stage: <strong>{result.inputs.stage}</strong> · based on {result.inputs.windowDays} days: average
                    max {Number(result.inputs.avgTmaxC).toFixed(1)} °C, rain {Number(result.inputs.rain7Mm).toFixed(1)} mm,
                    ET₀ {Number(result.inputs.et0Sum7Mm).toFixed(1)} mm
                  </p>
                  {result.scenario.extraWaterNeededMm > 0.05 && (
                    <p className="mt-2 rounded-lg bg-sky-100 p-2 text-sm text-soil-800">
                      In this scenario the crop is short of about{' '}
                      <strong>{Number(result.scenario.extraWaterNeededMm).toFixed(1)} mm</strong> of water this week.
                    </p>
                  )}
                </Card>

                <Card title="Baseline vs scenario">
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis domain={[0, 1]} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="Baseline" fill="#8a5a3b" />
                        <Bar dataKey="Scenario" fill="#22a85a" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="text-xs uppercase text-soil-600">
                          <th className="p-2">Measure</th>
                          <th className="p-2">Baseline</th>
                          <th className="p-2">Scenario</th>
                          <th className="p-2">Change</th>
                        </tr>
                      </thead>
                      <tbody>
                        <Row label="Crop water need (mm)" hint="ETc = Kc × ET₀" baseline={result.baseline.etcMm} scenario={result.scenario.etcMm} />
                        <Row label="Water supplied (mm)" hint="80% of rain + irrigation" baseline={result.baseline.supplyMm} scenario={result.scenario.supplyMm} />
                        <Row label="Water ratio" hint="supplied ÷ needed, max 1" baseline={result.baseline.waterRatio} scenario={result.scenario.waterRatio} />
                        <Row label="Water stress loss" hint="Ky × (1 − ratio)" baseline={result.baseline.waterLoss} scenario={result.scenario.waterLoss} />
                        <Row label="Heat loss" hint="4% per °C above 32 °C" baseline={result.baseline.heatLoss} scenario={result.scenario.heatLoss} />
                        <Row label="Relative yield" hint="1.00 = no loss" baseline={result.baseline.relativeYield} scenario={result.scenario.relativeYield} />
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-xs text-soil-600">{result.note}</p>
                </Card>
              </>
            )}

            <Card title="How this is calculated">
              <ol className="list-decimal space-y-1 pl-5 text-sm text-soil-800">
                <li>Crop water need = Kc × ET₀ (FAO-56), where Kc depends on the growth stage.</li>
                <li>Water supplied = 80% of rain + irrigation.</li>
                <li>Water stress loss = Ky × (1 − supplied ÷ needed) (FAO-33).</li>
                <li>Heat loss = 4% per °C of average daily maximum above 32 °C.</li>
                <li>Relative yield = (1 − water loss) × (1 − heat loss).</li>
              </ol>
              <p className="mt-3 text-xs text-soil-600">
                Simplified model with assumed parameters. It shows relative change, not tonnes per hectare.
              </p>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}