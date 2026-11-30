import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import AddFarmPage from './pages/AddFarmPage'
import DashboardPage from './pages/DashboardPage'
import FarmDetailsPage from './pages/FarmDetailsPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import SimulationPage from './pages/SimulationPage'
import TwinPage from './pages/TwinPage'
import ProfilePage from './pages/ProfilePage'

function guarded(page) {
  return <ProtectedRoute>{page}</ProtectedRoute>
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={guarded(<DashboardPage />)} />
        <Route path="/farms/new" element={guarded(<AddFarmPage />)} />
        <Route path="/farms/:farmId/simulate" element={guarded(<SimulationPage />)} />
        <Route path="/farms/:farmId/twin" element={guarded(<TwinPage />)} />
        <Route path="/farms/:farmId" element={guarded(<FarmDetailsPage />)} />
                <Route path="/profile" element={guarded(<ProfilePage />)} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}