import { useQuery } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router-dom'
import ProductCard from '../components/ProductCard'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { useFavoriteIds, useToggleFavorite } from '../lib/favorites'

export default function Favorites() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const favorites = useFavoriteIds()
  const toggle = useToggleFavorite()
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['favorites'],
    queryFn: () => api('/api/favorites'),
    enabled: Boolean(user),
  })

  if (loading) return <div className="container section muted">Загрузка…</div>
  if (!user) return <Navigate to="/login" state={{ from: '/favorites' }} replace />

  function like(product) {
    if (!user) {
      navigate('/login', { state: { from: '/favorites' } })
      return
    }
    toggle.mutate(product.id)
  }

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Избранное</h1>
          <p className="muted">Устройства, которые вам понравились</p>
        </div>
      </div>
      {isLoading && <p className="muted">Загрузка…</p>}
      {isError && <p className="notice">Не удалось загрузить избранное: {error.message}</p>}
      {!isLoading && (data?.items || []).length === 0 && (
        <p className="muted">Пока пусто. Нажмите ♥ на карточке телефона.</p>
      )}
      <div className="product-grid">
        {(data?.items || []).map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            liked={favorites.has(product.id)}
            onLike={like}
          />
        ))}
      </div>
    </div>
  )
}
