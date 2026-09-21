import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import Layout from './components/layout/Layout'
import ProtectedRoute from './components/common/ProtectedRoute'

import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import DashboardPage from './pages/DashboardPage'
import ListingsPage from './pages/ListingsPage'
import OrdersPage from './pages/OrdersPage'
import SettlementsPage from './pages/SettlementsPage'
import LedgerPage from './pages/LedgerPage'
import ProfilePage from './pages/ProfilePage'
import TelemetryPage from './pages/TelemetryPage'
import AdminDashboardPage from './pages/AdminDashboardPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10_000,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Protected routes — any authenticated user */}
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/listings" element={<ListingsPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/settlements" element={<SettlementsPage />} />
              <Route path="/ledger" element={<LedgerPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/telemetry" element={<TelemetryPage />} />
            </Route>
          </Route>

          {/* Admin-only route */}
          <Route element={<ProtectedRoute requiredRole="ADMIN" />}>
            <Route element={<Layout />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
            </Route>
          </Route>

          {/* Default redirect */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
