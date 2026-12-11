import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ProductCard from '../components/ProductCard'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { useFavoriteIds, useToggleFavorite } from '../lib/favorites'

const empty = { search: '', brand: '', storage: '', condition: '', minPrice: '', maxPrice: '' }

export default function Catalog() {
  const [filters, setFilters] = useState(empty)
  const [applied, setApplied] = useState(empty)
  const { user } = useAuth()
  const navigate = useNavigate()
  const favorites = useFavoriteIds()
  const toggle = useToggleFavorite()

  function like(product) {
    if (!user) {
      navigate('/login', { state: { from: '/catalog' } })
      return
    }
    toggle.mutate(product.id)
  }

  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(applied)) {
    if (value) params.set(key, value)
  }

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['products', params.toString()],
    queryFn: () => api(`/api/products?${params.toString()}`),
  })

  function update(field, value) {
    setFilters((current) => ({ ...current, [field]: value }))
  }

  function submit(event) {
    event.preventDefault()
    setApplied(filters)
  }

  function reset() {
    setFilters(empty)
    setApplied(empty)
  }

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Каталог</h1>
          <p className="muted">Проверенные смартфоны в наличии</p>
        </div>
        <span className="muted small">{data ? `${data.total} устройств` : '…'}</span>
      </div>

      <form className="filters card" onSubmit={submit}>
        <input
          className="input"
          placeholder="Поиск по модели"
          value={filters.search}
          onChange={(event) => update('search', event.target.value)}
        />
        <input
          className="input"
          placeholder="Бренд"
          value={filters.brand}
          onChange={(event) => update('brand', event.target.value)}
        />
        <input
          className="input"
          placeholder="Память, ГБ"
          value={filters.storage}
          onChange={(event) => update('storage', event.target.value)}
        />
        <select
          className="input"
          value={filters.condition}
          onChange={(event) => update('condition', event.target.value)}
        >
          <option value="">Любое состояние</option>
          <option value="new">Новый</option>
          <option value="excellent">Отличное</option>
          <option value="good">Хорошее</option>
          <option value="fair">Удовлетворительное</option>
        </select>
        <input
          className="input"
          type="number"
          placeholder="Цена от"
          value={filters.minPrice}
          onChange={(event) => update('minPrice', event.target.value)}
        />
        <input
          className="input"
          type="number"
          placeholder="Цена до"
          value={filters.maxPrice}
          onChange={(event) => update('maxPrice', event.target.value)}
        />
        <div className="filters-actions">
          <button type="submit" className="btn btn-primary">
            Показать
          </button>
          <button type="button" className="btn btn-ghost" onClick={reset}>
            Сбросить
          </button>
        </div>
      </form>

      {isLoading && <p className="muted section">Загрузка каталога…</p>}
      {isError && <p className="notice section">Каталог недоступен: {error.message}</p>}
      {!isLoading && data?.items.length === 0 && (
        <p className="muted section">Ничего не найдено. Попробуйте изменить фильтры.</p>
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
