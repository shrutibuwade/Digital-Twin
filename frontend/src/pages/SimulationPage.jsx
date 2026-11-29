import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

function Slider({ label, value, min, max, step, unit, onChange }) {
  return (
    <div className="mb-4">
      <label className="mb-1 block text-sm font-medium text-soil-800">
        {label}: <strong>{value} {unit}</strong>
      </label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
      />
    </div>
  )
}

function Row({ label, baseline, scenario, digits = 2 }) {
  return (
    <tr className="border-t border-soil-100">
      <td className="p-2">{label}</td>
      <td className="p-2">{Number(baseline).toFixed(digits)}</td>
      <td className="p-2">{Number(scenario).toFixed(digits)}</td>
    </tr>
  )
}

export default function SimulationPage() {
  const { farmId } = useParams()
  const navigate = useNavigate()
  const [tempChange, setTempChange] = useState(0)
  const [rainChange, setRainChange] = useState(0)
  const [baselineIrrigation, setBaselineIrrigation] = useState(20)
  const [irrigation, setIrrigation] = useState(20)
  const [result, setResult] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function run() {
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch(`/api/farms/${farmId}/simulate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          tempChangeC: tempChange,
          rainChangePercent: rainChange,
          baselineIrrigationMm: baselineIrrigation,
          irrigationMm: irrigation,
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

  const chartData = result
    ? [
        {
          name: 'Relative yield',
          Baseline: Number(result.baseline.relativeYield.toFixed(3)),
          Scenario: Number(result.scenario.relativeYield.toFixed(3)),
        },
        {
          name: 'Water ratio',
          Baseline: Number(result.baseline.waterRatio.toFixed(3)),
          Scenario: Number(result.scenario.waterRatio.toFixed(3)),
        },
      ]
    : []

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

      <main className="mx-auto max-w-xl p-6">
        <h2 className="mb-1 text-2xl font-bold text-leaf-900">What-if simulation</h2>
        <p className="mb-4 text-sm text-soil-600">
          Uses this farm&apos;s real last 7 days of weather and its current growth stage.
        </p>

        <div className="mb-4 rounded-xl bg-white p-5 shadow-sm">
          <Slider label="Temperature change" value={tempChange} min={-5} max={10} step={0.5}
            unit="°C" onChange={setTempChange} />
          <Slider label="Rainfall change" value={rainChange} min={-100} max={100} step={5}
            unit="%" onChange={setRainChange} />
          <Slider label="Current irrigation (per week)" value={baselineIrrigation} min={0} max={100} step={1}
            unit="mm" onChange={setBaselineIrrigation} />
          <Slider label="Scenario irrigation (per week)" value={irrigation} min={0} max={100} step={1}
            unit="mm" onChange={setIrrigation} />
          <button
            onClick={run}
            disabled={busy}
            className="rounded bg-leaf-600 px-4 py-2 font-semibold text-white hover:bg-leaf-700 disabled:opacity-50"
          >
            {busy ? 'Running...' : 'Run simulation'}
          </button>
          {message && <p className="mt-3 text-sm text-soil-600">{message}</p>}
        </div>

        {result && (
          <>
            <div className="mb-4 rounded-xl border-l-4 border-wheat-500 bg-wheat-100 p-5 shadow-sm">
              <p className="text-3xl font-bold">
                {result.yieldChangePercent > 0 ? '+' : ''}{result.yieldChangePercent}% yield index
              </p>
              <p className="text-soil-800">
                Scenario vs baseline at the {result.inputs.stage} stage
              </p>
              <p className="text-sm text-soil-600">
                Based on {result.inputs.windowDays} days: average max {Number(result.inputs.avgTmaxC).toFixed(1)} °C,
                rain {Number(result.inputs.rain7Mm).toFixed(1)} mm, ET₀ {Number(result.inputs.et0Sum7Mm).toFixed(1)} mm
              </p>
            </div>

            <div className="mb-4 h-56 rounded-xl bg-white p-3 shadow-sm">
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

            <div className="overflow-x-auto rounded-xl bg-white p-3 shadow-sm">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-soil-600">
                    <th className="p-2">Measure</th>
                    <th className="p-2">Baseline</th>
                    <th className="p-2">Scenario</th>
                  </tr>
                </thead>
                <tbody>
                  <Row label="Crop water need ETc (mm)" baseline={result.baseline.etcMm} scenario={result.scenario.etcMm} />
                  <Row label="Water supplied (mm)" baseline={result.baseline.supplyMm} scenario={result.scenario.supplyMm} />
                  <Row label="Water ratio" baseline={result.baseline.waterRatio} scenario={result.scenario.waterRatio} />
                  <Row label="Water stress loss" baseline={result.baseline.waterLoss} scenario={result.scenario.waterLoss} />
                  <Row label="Heat loss" baseline={result.baseline.heatLoss} scenario={result.scenario.heatLoss} />
                  <Row label="Relative yield (1.00 = no loss)" baseline={result.baseline.relativeYield} scenario={result.scenario.relativeYield} />
                  <Row label="Extra water needed (mm)" baseline={result.baseline.extraWaterNeededMm} scenario={result.scenario.extraWaterNeededMm} />
                </tbody>
              </table>
              <p className="mt-2 text-xs text-soil-600">{result.note}</p>
            </div>
          </>
        )}
      </main>
    </div>
  )
}