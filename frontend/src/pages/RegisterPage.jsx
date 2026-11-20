import { useState } from 'react'

export default function RegisterPage() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

    async function handleSubmit(event) {
    event.preventDefault()
    setMessage('Sending...')
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, password }),
      })
      const data = await response.json()
      if (response.ok) {
        setMessage('Account created. You can log in now.')
      } else {
        setMessage(data.error || 'Something went wrong')
      }
    } catch {
      setMessage('Cannot reach the server. Is Java running?')
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-xl bg-white p-6 shadow"
      >
        <h1 className="mb-1 text-2xl font-bold text-emerald-800">KrishiMitra</h1>
        <p className="mb-6 text-stone-600">Create your farmer account</p>

        <label className="mb-1 block text-sm font-medium text-stone-700">Full name</label>
        <input
          className="mb-4 w-full rounded border border-stone-300 p-2"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />

        <label className="mb-1 block text-sm font-medium text-stone-700">Email</label>
        <input
          type="email"
          className="mb-4 w-full rounded border border-stone-300 p-2"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label className="mb-1 block text-sm font-medium text-stone-700">Password</label>
        <input
          type="password"
          minLength={8}
          className="mb-6 w-full rounded border border-stone-300 p-2"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button
          type="submit"
          className="w-full rounded bg-emerald-700 p-2 font-semibold text-white hover:bg-emerald-800"
        >
          Register
        </button>

        {message && <p className="mt-4 text-sm text-stone-600">{message}</p>}
      </form>
    </main>
  )
}