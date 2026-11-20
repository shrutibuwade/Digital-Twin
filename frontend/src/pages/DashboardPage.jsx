import { useEffect, useState } from 'react'

export default function DashboardPage() {
  const [text, setText] = useState('Loading...')

  useEffect(() => {
    const token = localStorage.getItem('token')
    fetch('/api/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (response.ok) {
          const data = await response.json()
          setText(`Logged in as ${data.email}`)
        } else {
          setText(`Not logged in (status ${response.status})`)
        }
      })
      .catch(() => setText('Cannot reach the server'))
  }, [])

  return (
    <main className="min-h-screen bg-stone-50 p-8">
      <h1 className="text-3xl font-bold text-emerald-800">Dashboard (test)</h1>
      <p className="mt-4 text-stone-700">{text}</p>
    </main>
  )
}