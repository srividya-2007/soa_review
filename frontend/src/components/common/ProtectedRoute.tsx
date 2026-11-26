import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'

interface Props {
  requiredRole?: string
}

export default function ProtectedRoute({ requiredRole }: Props) {
  const { isAuthenticated, role } = useAuthStore()

  if (!isAuthenticated) return <Navigate to="/login" replace />

  if (requiredRole && role !== requiredRole) {
    // If no specific role required, any authenticated user passes
    // If wrong role, redirect to their appropriate dashboard
    if (role === 'ADMIN') return <Navigate to="/admin" replace />
    if (role === 'CONSUMER') return <Navigate to="/consumer" replace />
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}
