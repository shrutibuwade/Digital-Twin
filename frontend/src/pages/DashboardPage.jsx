import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const cards = [
  { title: 'Crop Health', icon: '🌱', style: 'bg-leaf-100 border-leaf-500' },
  { title: 'Latest NDVI', icon: '🛰️', style: 'bg-wheat-100 border-wheat-500' },
  { title: 'Weather', icon: '🌦️', style: 'bg-sky-100 border-sky-500' },
  { title: 'Estimated Yield', icon: '🌾', style: 'bg-soil-100 border-soil-600' },
]

export default function DashboardPage() {
  const [email, setEmail] = useState('')
  const navigate = useNavigate()

    useEffect(() => {
    const token = localStorage.getItem('token')
    fetch('/api/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (response.ok) {
          const data = await response.json()
          setEmail(data.email)
        } else if (response.status === 401) {
          localStorage.removeItem('token')
          navigate('/login')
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
        <h2 className="mb-1 text-2xl font-bold text-leaf-900">Your farm dashboard</h2>
        <p className="mb-6 text-soil-600">
          No farm added yet. We build farms and the map in the next steps.
        </p>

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