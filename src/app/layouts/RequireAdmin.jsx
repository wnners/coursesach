import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../lib/auth-context'

export default function RequireAdmin({ children }) {
  const { user, admin, loading } = useAuth()
  const location = useLocation()

  if (loading) return <div className="container section muted">Загрузка…</div>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  if (!admin) return <div className="container section">Недостаточно прав.</div>
  return children
}
