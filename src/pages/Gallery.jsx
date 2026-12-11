import { useQuery } from '@tanstack/react-query'
import ProductCard from '../components/ProductCard'
import { api } from '../lib/api'

export default function Gallery() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['gallery'],
    queryFn: () => api('/api/gallery'),
  })

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Галерея</h1>
          <p className="muted">Устройства, которые уже нашли новых владельцев</p>
        </div>
      </div>
      {isLoading && <p className="muted">Загрузка…</p>}
      {isError && <p className="notice">Галерея недоступна: {error.message}</p>}
      {!isLoading && data?.items.length === 0 && (
        <p className="muted">Проданных устройств пока нет.</p>
      )}
      <div className="product-grid">
        {(data?.items || []).map((product) => (
          <ProductCard key={product.id} product={product} sold />
        ))}
      </div>
    </div>
  )
}
