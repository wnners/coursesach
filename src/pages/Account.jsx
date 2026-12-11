import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import ContactLinks from '../components/ContactLinks'
import ProductCard from '../components/ProductCard'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { useFavoriteIds, useToggleFavorite } from '../lib/favorites'
import { date, price, title } from '../lib/format'

const tabs = [
  ['profile', 'Профиль'],
  ['bookings', 'Брони'],
  ['requests', 'Заявки'],
  ['favorites', 'Избранное'],
]

const statusLabels = {
  pending: 'Ожидает подтверждения',
  confirmed: 'Подтверждена',
  cancelled: 'Отменена',
  expired: 'Истекла',
  new: 'Новая',
  evaluated: 'Оценена',
  accepted: 'Принята',
  rejected: 'Отклонена',
  converted: 'Конвертирована',
}

const providerLabels = {
  password: 'Email и пароль',
  google: 'Google',
  local: 'Локальный вход',
}

function productImage(product) {
  return (product?.images || []).find(Boolean)?.url || ''
}

function AccountContent({ user }) {
  const queryClient = useQueryClient()
  const { refreshProfile } = useAuth()
  const [tab, setTab] = useState('profile')
  const [message, setMessage] = useState('')
  const [profileForm, setProfileForm] = useState({
    name: user.name || '',
    phone: user.phone || '',
  })
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' })
  const favorites = useFavoriteIds()
  const toggle = useToggleFavorite()

  const bookings = useQuery({
    queryKey: ['account-bookings'],
    queryFn: () => api('/api/account/bookings'),
    enabled: tab === 'bookings',
  })
  const requests = useQuery({
    queryKey: ['account-requests'],
    queryFn: () => api('/api/account/requests'),
    enabled: tab === 'requests',
  })
  const favoriteList = useQuery({
    queryKey: ['favorites'],
    queryFn: () => api('/api/favorites'),
    enabled: tab === 'favorites',
  })

  const saveProfile = useMutation({
    mutationFn: () => api('/api/account/profile', { method: 'PATCH', body: profileForm }),
    onSuccess: async () => {
      await refreshProfile()
      setMessage('Профиль сохранён')
    },
    onError: (error) => setMessage(error.message),
  })

  const savePassword = useMutation({
    mutationFn: () =>
      api('/api/account/password', {
        method: 'POST',
        body: passwordForm,
      }),
    onSuccess: () => {
      setPasswordForm({ currentPassword: '', newPassword: '' })
      setMessage('Пароль изменён')
    },
    onError: (error) => setMessage(error.message),
  })

  const cancelBooking = useMutation({
    mutationFn: (id) => api(`/api/account/bookings/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['account-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['admin-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      queryClient.invalidateQueries({ queryKey: ['products'] })
      queryClient.invalidateQueries({ queryKey: ['product'] })
      setMessage('Бронь отменена')
    },
    onError: (error) => setMessage(error.message),
  })

  function like(product) {
    toggle.mutate(product.id)
  }

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Личный кабинет</h1>
          <p className="muted">{user.email}</p>
        </div>
        <Link to="/catalog" className="btn btn-ghost">
          В каталог
        </Link>
      </div>

      <div className="account-tabs">
        {tabs.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={tab === value ? 'active' : ''}
            onClick={() => {
              setTab(value)
              setMessage('')
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {message && <p className="notice">{message}</p>}

      {tab === 'profile' && (
        <div className="account-grid">
          <section className="card form">
            <h2>Профиль</h2>
            <label>
              Имя
              <input
                className="input"
                value={profileForm.name}
                onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })}
              />
            </label>
            <label>
              Телефон
              <input
                className="input"
                type="tel"
                value={profileForm.phone}
                onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })}
              />
            </label>
            <p className="muted small">
              Email: {user.email} · Вход: {providerLabels[user.provider] || user.provider}
              {user.createdAt ? ` · Регистрация: ${date(user.createdAt)}` : ''}
            </p>
            <button
              className="btn btn-primary"
              onClick={() => saveProfile.mutate()}
              disabled={saveProfile.isPending}
            >
              {saveProfile.isPending ? 'Сохраняем…' : 'Сохранить профиль'}
            </button>
          </section>

          {user.provider === 'password' ? (
            <section className="card form">
              <h2>Смена пароля</h2>
              <label>
                Текущий пароль
                <input
                  className="input"
                  type="password"
                  autoComplete="current-password"
                  value={passwordForm.currentPassword}
                  onChange={(event) =>
                    setPasswordForm({ ...passwordForm, currentPassword: event.target.value })
                  }
                />
              </label>
              <label>
                Новый пароль
                <input
                  className="input"
                  type="password"
                  autoComplete="new-password"
                  value={passwordForm.newPassword}
                  onChange={(event) =>
                    setPasswordForm({ ...passwordForm, newPassword: event.target.value })
                  }
                />
              </label>
              <button
                className="btn btn-ghost"
                onClick={() => savePassword.mutate()}
                disabled={savePassword.isPending}
              >
                {savePassword.isPending ? 'Меняем…' : 'Изменить пароль'}
              </button>
            </section>
          ) : (
            <section className="card form">
              <h2>Смена пароля</h2>
              <p className="muted">Аккаунт создан через Google — пароль не используется.</p>
            </section>
          )}
        </div>
      )}

      {tab === 'bookings' && (
        <section className="card form">
          <h2>Мои брони</h2>
          {bookings.isLoading && <p className="muted">Загрузка…</p>}
          {bookings.isError && <p className="notice">{bookings.error.message}</p>}
          {!bookings.isLoading && (bookings.data?.items || []).length === 0 && (
            <p className="muted">Броней пока нет.</p>
          )}
          <div className="account-list">
            {(bookings.data?.items || []).map((booking) => {
              const product = booking.product
              return (
                <article key={booking.id} className="account-item">
                  <div className="account-item-main">
                    {productImage(product) ? (
                      <img src={productImage(product)} alt="" className="account-thumb" />
                    ) : (
                      <div className="account-thumb placeholder">Нет фото</div>
                    )}
                    <div>
                      <strong>{product ? title(product) : 'Устройство удалено'}</strong>
                      <div className="muted small">
                        Бронь от {date(booking.createdAt)} · до {date(booking.expiresAt)}
                      </div>
                      {product && <div className="small">{price(product.price, product.currency)}</div>}
                    </div>
                  </div>
                  <div className="account-item-side">
                    <span className={`badge status-${booking.status}`}>
                      {statusLabels[booking.status] || booking.status}
                    </span>
                    {['pending', 'confirmed'].includes(booking.status) && (
                      <button
                        type="button"
                        className="link small danger"
                        onClick={() => {
                          if (window.confirm('Отменить бронь?')) cancelBooking.mutate(booking.id)
                        }}
                      >
                        Отменить
                      </button>
                    )}
                    {product && (
                      <Link to={`/product/${product.id}`} className="link small">
                        Открыть товар
                      </Link>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {tab === 'requests' && (
        <section className="card form">
          <h2>Мои заявки Trade-In</h2>
          {requests.isLoading && <p className="muted">Загрузка…</p>}
          {requests.isError && <p className="notice">{requests.error.message}</p>}
          {!requests.isLoading && (requests.data?.items || []).length === 0 && (
            <p className="muted">Заявок пока нет.</p>
          )}
          <div className="account-list">
            {(requests.data?.items || []).map((request) => {
              const device = request.device || {}
              return (
                <article key={request.id} className="account-item">
                  <div>
                    <strong>
                      {device.brand} {device.model} {device.storage} ГБ
                    </strong>
                    <div className="muted small">
                      Заявка №{request.code || request.id} · {date(request.createdAt)}
                    </div>
                    <div className="small">
                      Оценка:{' '}
                      {request.rangeLow
                        ? `от ${price(request.rangeLow)} до ${price(request.rangeHigh)}`
                        : price(request.estimate)}
                    </div>
                    {request.comment && <div className="muted small">{request.comment}</div>}
                  </div>
                  <div className="account-item-side">
                    <span className={`badge status-${request.status}`}>
                      {statusLabels[request.status] || request.status}
                    </span>
                    <ContactLinks title="Уточнить детали" />
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {tab === 'favorites' && (
        <section>
          <h2>Избранное</h2>
          {favoriteList.isLoading && <p className="muted">Загрузка…</p>}
          {favoriteList.isError && <p className="notice">{favoriteList.error.message}</p>}
          {!favoriteList.isLoading && (favoriteList.data?.items || []).length === 0 && (
            <p className="muted">Пока пусто. Нажмите ♥ на карточке телефона.</p>
          )}
          <div className="product-grid">
            {(favoriteList.data?.items || []).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                liked={favorites.has(product.id)}
                onLike={like}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export default function Account() {
  const { user, loading, admin } = useAuth()

  if (loading) return <div className="container section muted">Загрузка…</div>
  if (!user) return <Navigate to="/login" state={{ from: '/account' }} replace />
  if (admin) return <Navigate to="/admin" replace />
  return <AccountContent key={user.uid} user={user} />
}
