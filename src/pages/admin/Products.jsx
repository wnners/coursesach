import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { price, title } from '../../lib/format'

export default function Products() {
  const [search, setSearch] = useState('')
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => api('/api/admin/products?status=all'),
  })

  const remove = useMutation({
    mutationFn: (id) => api(`/api/admin/products/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
  })

  const items = (data?.items || []).filter((product) =>
    title(product).toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Товары</h1>
          <p className="muted">Каталог и склад</p>
        </div>
        <Link to="/admin/products/new" className="btn btn-primary">
          Добавить товар
        </Link>
      </div>

      <input
        className="input"
        placeholder="Поиск по названию"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {isLoading && <p className="muted">Загрузка…</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Устройство</th>
              <th>Состояние</th>
              <th>Цена</th>
              <th>Закупка</th>
              <th>Статус</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((product) => (
              <tr key={product.id}>
                <td>
                  <div className="cell-main">
                    {product.images?.[0]?.url && <img src={product.images[0].url} alt="" className="cell-thumb" />}
                    <div>
                      <strong>{title(product)}</strong>
                      <div className="muted small">{product.sku || product.id}</div>
                    </div>
                  </div>
                </td>
                <td>{product.condition}</td>
                <td>{price(product.price, product.currency)}</td>
                <td>{price(product.costPrice, product.currency)}</td>
                <td>
                  <span className={`badge status-${product.status}`}>{product.status}</span>
                </td>
                <td className="row-actions">
                  <Link to={`/admin/products/${product.id}`} className="link small">
                    Изменить
                  </Link>
                  <button
                    type="button"
                    className="link small danger"
                    onClick={() => {
                      if (window.confirm('Удалить товар и его фото?')) remove.mutate(product.id)
                    }}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!isLoading && items.length === 0 && <p className="muted">Товаров пока нет.</p>}
    </div>
  )
}
