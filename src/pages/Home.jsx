import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import ContactLinks from '../components/ContactLinks'
import InstallApp from '../components/InstallApp'
import ProductCard from '../components/ProductCard'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { useFavoriteIds, useToggleFavorite } from '../lib/favorites'

export default function Home() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const favorites = useFavoriteIds()
  const toggle = useToggleFavorite()
  const { data, isError, error } = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: () => api('/api/products?limit=6'),
  })

  function like(product) {
    if (!user) {
      navigate('/login', { state: { from: '/' } })
      return
    }
    toggle.mutate(product.id)
  }

  return (
    <>
      <section className="hero-section container">
        <div className="hero-copy">
          <span className="eyebrow">Астана · проверенные устройства</span>
          <h1>Смартфоны с историей, а не с сюрпризами</h1>
          <p className="lead">
            Покупаем, продаём и принимаем по Trade-In. Каждое устройство проходит проверку,
            состояние и цена указаны честно.
          </p>
          <div className="hero-actions">
            <Link to="/catalog" className="btn btn-primary">
              Смотреть каталог
            </Link>
            <Link to="/trade-in" className="btn btn-ghost">
              Оценить Trade-In
            </Link>
          </div>
          <div className="hero-stats">
            <div>
              <strong>24 ч</strong>
              <span className="muted small">бронь устройства</span>
            </div>
            <div>
              <strong>Проверка</strong>
              <span className="muted small">перед продажей</span>
            </div>
            <div>
              <strong>Trade-In</strong>
              <span className="muted small">iPhone и Android</span>
            </div>
          </div>
          <ContactLinks title="Есть телефон на продажу? Напишите напрямую" />
          <InstallApp />
        </div>
        <div className="hero-panel">
          <div className="hero-panel-inner">
            <span className="badge">Онлайн-витрина</span>
            <h2>Что можете сделать сейчас</h2>
            <ul className="check-list">
              <li>Забронировать устройство на 24 часа</li>
              <li>Получить предварительную оценку Trade-In</li>
              <li>Посмотреть проданные устройства и их состояние</li>
              <li>Подписаться на новые поступления в Telegram</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="container section">
        <div className="section-head">
          <div>
            <h2>В наличии</h2>
            <p className="muted">Актуальные устройства из каталога</p>
          </div>
          <Link to="/catalog" className="btn btn-ghost">
            Весь каталог
          </Link>
        </div>
        {isError && (
          <p className="notice">Каталог недоступен: {error.message}. Проверьте Firebase в backend/.env.</p>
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
          {data && data.items.length === 0 && (
            <p className="muted">Каталог пока пуст. Добавьте товары в админке.</p>
          )}
        </div>
      </section>

      <section className="container section">
        <div className="feature-grid">
          <div className="card feature">
            <h3>Trade-In</h3>
            <p className="muted">Предварительная оценка по модели, памяти и состоянию.</p>
            <Link to="/trade-in" className="link">
              Рассчитать →
            </Link>
          </div>
          <div className="card feature">
            <h3>Галерея</h3>
            <p className="muted">Реальные проданные устройства и их история.</p>
            <Link to="/gallery" className="link">
              Смотреть →
            </Link>
          </div>
          <div className="card feature">
            <h3>Telegram</h3>
            <p className="muted">Новые поступления и выгодные предложения в боте.</p>
            <span className="muted small">Подключение в настройках админки</span>
          </div>
        </div>
      </section>
    </>
  )
}
