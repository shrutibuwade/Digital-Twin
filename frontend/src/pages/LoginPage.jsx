import { useState } from 'react'
import { Link, useNavigate} from 'react-router-dom'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const navigate = useNavigate()

   async function handleSubmit(event) {
    event.preventDefault()
    setMessage('Checking...')
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await response.json()
      if (response.ok) {
        localStorage.setItem('token', data.token)
        setMessage('Logged in. Token saved in the browser.')
        navigate('/dashboard')
      } else {
        setMessage(data.error || 'Login failed')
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
        <p className="mb-6 text-stone-600">Log in to your farm</p>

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
          className="mb-6 w-full rounded border border-stone-300 p-2"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button
          type="submit"
          className="w-full rounded bg-emerald-700 p-2 font-semibold text-white hover:bg-emerald-800"
        >
          Log in
        </button>

        {message && <p className="mt-4 text-sm text-stone-600">{message}</p>}

        <p className="mt-4 text-sm text-stone-600">
          No account?{' '}
          <Link to="/register" className="font-medium text-emerald-700 underline">
            Register
          </Link>
        </p>
      </form>
    </main>
  )
}