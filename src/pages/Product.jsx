import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ContactLinks from '../components/ContactLinks'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { useFavoriteIds, useToggleFavorite } from '../lib/favorites'
import { price, title } from '../lib/format'

const conditions = {
  new: 'Новый',
  excellent: 'Отличное',
  good: 'Хорошее',
  fair: 'Удовлетворительное',
  broken: 'На запчасти',
}

function BookingForm({ product, user }) {
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    comment: '',
  })
  const [sent, setSent] = useState('')

  const booking = useMutation({
    mutationFn: (payload) => api('/api/bookings', { method: 'POST', body: payload }),
    onSuccess: () => {
      setSent('Бронь создана. Мы свяжемся с вами для подтверждения.')
      setForm({ name: user?.name || '', phone: user?.phone || '', comment: '' })
    },
    onError: (mutationError) => setSent(mutationError.message),
  })

  function submit(event) {
    event.preventDefault()
    setSent('')
    booking.mutate({ ...form, productId: product.id })
  }

  return (
    <form className="booking-form card" onSubmit={submit}>
      <h3>Забронировать на 24 часа</h3>
      <input
        className="input"
        placeholder="Имя"
        required
        value={form.name}
        onChange={(event) => setForm({ ...form, name: event.target.value })}
      />
      <input
        className="input"
        placeholder="Телефон"
        required
        value={form.phone}
        onChange={(event) => setForm({ ...form, phone: event.target.value })}
      />
      <textarea
        className="input"
        rows="3"
        placeholder="Комментарий"
        value={form.comment}
        onChange={(event) => setForm({ ...form, comment: event.target.value })}
      />
      <button className="btn btn-primary" disabled={booking.isPending}>
        {booking.isPending ? 'Отправляем…' : 'Забронировать'}
      </button>
      {sent && <p className="notice">{sent}</p>}
    </form>
  )
}

export default function Product() {
  const { id } = useParams()
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const favorites = useFavoriteIds()
  const toggle = useToggleFavorite()
  const [activeImage, setActiveImage] = useState(0)

  const { data: product, isLoading, error } = useQuery({
    queryKey: ['product', id],
    queryFn: () => api(`/api/products/${id}`),
  })

  if (isLoading) return <div className="container section muted">Загрузка…</div>
  if (error) return <div className="container section">Товар не найден.</div>

  const images = (product.images || []).filter(Boolean)
  const available = product.status === 'available'
  const liked = favorites.has(product.id)

  function like() {
    if (!user) {
      navigate('/login', { state: { from: `/product/${product.id}` } })
      return
    }
    toggle.mutate(product.id)
  }

  return (
    <div className="container section">
      <Link to="/catalog" className="link small">
        ← Назад в каталог
      </Link>
      <div className="product-page">
        <div className="product-gallery">
          <div className="gallery-main">
            {images[activeImage] ? (
              <img src={images[activeImage].url} alt={title(product)} />
            ) : (
              <div className="product-placeholder">Нет фото</div>
            )}
          </div>
          {images.length > 1 && (
            <div className="gallery-thumbs">
              {images.map((image, index) => (
                <button
                  key={image.path}
                  type="button"
                  className={index === activeImage ? 'thumb active' : 'thumb'}
                  onClick={() => setActiveImage(index)}
                >
                  <img src={image.url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-info">
          <span className={available ? 'badge' : 'badge badge-muted'}>
            {available ? 'В наличии' : product.status === 'reserved' ? 'Забронировано' : 'Продано'}
          </span>
          <h1>{title(product)}</h1>
          <p className="muted">
            {[product.color, conditions[product.condition], product.batteryHealth && `АКБ ${product.batteryHealth}%`]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <strong className="product-price">{price(product.price, product.currency)}</strong>
          <button
            type="button"
            className={liked ? 'like like-inline active' : 'like like-inline'}
            onClick={like}
          >
            ♥ {liked ? 'В избранном' : 'В избранное'} · {product.likes || 0}
          </button>

          {product.description && <p className="description">{product.description}</p>}

          <div className="specs">
            {Object.entries(product.specs || {}).map(([key, value]) => (
              <div key={key}>
                <span className="muted small">{key}</span>
                <span>{value}</span>
              </div>
            ))}
          </div>

          {available ? (
            authLoading ? (
              <p className="muted">Загрузка формы…</p>
            ) : (
              <BookingForm key={user?.uid || 'guest'} product={product} user={user} />
            )
          ) : (
            <p className="notice">Устройство недоступно для бронирования.</p>
          )}

          <ContactLinks title="Связаться напрямую по этому устройству" />
          <Link to="/trade-in" className="link">
            Хотите сдать своё устройство? Рассчитать Trade-In →
          </Link>
        </div>
      </div>
    </div>
  )
}
