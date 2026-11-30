import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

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
  ['rainfed', 'Rainfed (no irrigation)'],
]

const inputClass = 'w-full rounded-lg border border-soil-600/40 bg-white p-2.5 text-sm'
const labelClass = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-soil-600'

function Card({ title, children }) {
  return (
    <section className="rounded-2xl border-t-4 border-leaf-500 bg-white p-6 shadow-sm">
      <h3 className="mb-4 text-lg font-bold text-leaf-900">{title}</h3>
      {children}
    </section>
  )
}

function Field({ label, children }) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  )
}

function CheckGroup({ options, selected, onToggle }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([value, label]) => {
        const on = selected.includes(value)
        return (
          <button
            type="button"
            key={value}
            onClick={() => onToggle(value)}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${
              on ? 'border-leaf-600 bg-leaf-600 text-white' : 'border-soil-600/40 bg-white text-soil-800'
            }`}
          >
            {on ? '✓ ' : ''}{label}
          </button>
        )
      })}
    </div>
  )
}

const EMPTY = {
  fullName: '', email: '', phone: '', village: '', tehsil: '', district: '', state: '',
  pinCode: '', language: 'en', experienceYears: '', soilTypes: [], irrigationOptions: [],
}

export default function ProfilePage() {
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY)
  const [loaded, setLoaded] = useState(false)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` })

  useEffect(() => {
    fetch('/api/profile', { headers: headers() })
      .then(async (response) => {
        if (response.status === 401) {
          localStorage.removeItem('token')
          navigate('/login')
          return
        }
        if (response.ok) {
          const data = await response.json()
          setForm({
            ...EMPTY,
            ...Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v ?? EMPTY[k] ?? ''])),
          })
        }
        setLoaded(true)
      })
      .catch(() => {
        setMessage('Cannot reach the server. Is Java running?')
        setLoaded(true)
      })
  }, [navigate])

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  function toggle(field, value) {
    setForm((f) => ({
      ...f,
      [field]: f[field].includes(value) ? f[field].filter((v) => v !== value) : [...f[field], value],
    }))
  }

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    try {
      const response = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...headers() },
        body: JSON.stringify({
          ...form,
          experienceYears: form.experienceYears === '' ? null : Number(form.experienceYears),
        }),
      })
      const data = await response.json()
      setMessage(response.ok ? 'Profile saved.' : data.error || 'Could not save the profile')
    } catch {
      setMessage('Cannot reach the server. Is Java running?')
    }
    setSaving(false)
  }

  const initial = form.fullName ? form.fullName[0].toUpperCase() : '?'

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
        <section className="flex items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-wheat-500 text-2xl font-bold text-soil-800">
            {initial}
          </span>
          <div>
            <h2 className="text-3xl font-bold text-leaf-900">{form.fullName || 'Your profile'}</h2>
            <p className="text-soil-600">{form.email}</p>
          </div>
        </section>

        {!loaded && <p className="text-soil-600">Loading...</p>}

        {loaded && (
          <form onSubmit={save} className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card title="Personal details">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name">
                    <input className={inputClass} value={form.fullName} maxLength={100}
                      onChange={(e) => set('fullName', e.target.value)} required />
                  </Field>
                  <Field label="Email (login ID)">
                    <input className={`${inputClass} bg-soil-100`} value={form.email} disabled />
                  </Field>
                  <Field label="Phone (10 digits)">
                    <input className={inputClass} value={form.phone} inputMode="numeric" maxLength={10}
                      onChange={(e) => set('phone', e.target.value.replace(/\D/g, ''))} />
                  </Field>
                  <Field label="Farming experience (years)">
                    <input className={inputClass} type="number" min="0" max="80" value={form.experienceYears}
                      onChange={(e) => set('experienceYears', e.target.value)} />
                  </Field>
                  <Field label="Preferred language">
                    <select className={inputClass} value={form.language}
                      onChange={(e) => set('language', e.target.value)}>
                      <option value="en">English</option>
                      <option value="hi">Hindi</option>
                    </select>
                  </Field>
                </div>
              </Card>

              <Card title="Address">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Village">
                    <input className={inputClass} value={form.village} maxLength={100}
                      onChange={(e) => set('village', e.target.value)} />
                  </Field>
                  <Field label="Tehsil / Block">
                    <input className={inputClass} value={form.tehsil} maxLength={100}
                      onChange={(e) => set('tehsil', e.target.value)} />
                  </Field>
                  <Field label="District">
                    <input className={inputClass} value={form.district} maxLength={100}
                      onChange={(e) => set('district', e.target.value)} />
                  </Field>
                  <Field label="State">
                    <input className={inputClass} value={form.state} maxLength={100}
                      onChange={(e) => set('state', e.target.value)} />
                  </Field>
                  <Field label="PIN code (6 digits)">
                    <input className={inputClass} value={form.pinCode} inputMode="numeric" maxLength={6}
                      onChange={(e) => set('pinCode', e.target.value.replace(/\D/g, ''))} />
                  </Field>
                </div>
              </Card>
            </div>

            <Card title="Farm resources">
              <p className="mb-2 text-sm font-semibold text-soil-800">Soil types you have</p>
              <CheckGroup options={SOILS} selected={form.soilTypes} onToggle={(v) => toggle('soilTypes', v)} />
              <p className="mb-2 mt-5 text-sm font-semibold text-soil-800">Irrigation options you have</p>
              <CheckGroup options={IRRIGATION} selected={form.irrigationOptions}
                onToggle={(v) => toggle('irrigationOptions', v)} />
            </Card>

            <div className="flex items-center gap-4">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-leaf-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-leaf-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save profile'}
              </button>
              {message && <span className="text-sm text-soil-800">{message}</span>}
            </div>
          </form>
        )}
      </main>
    </div>
  )
}