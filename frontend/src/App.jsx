import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import AddFarmPage from './pages/AddFarmPage'
import FarmDetailsPage from './pages/FarmDetailsPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
                <Route
          path="/farms/new"
          element={
            <ProtectedRoute>
              <AddFarmPage />
            </ProtectedRoute>
          }
        />
                <Route
          path="/farms/:farmId"
          element={
            <ProtectedRoute>
              <FarmDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}