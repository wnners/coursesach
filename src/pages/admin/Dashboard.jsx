import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import SummaryCard from '../../components/SummaryCard'
import { api } from '../../lib/api'
import { price } from '../../lib/format'

export default function Dashboard() {
  const summary = useQuery({ queryKey: ['finance-summary'], queryFn: () => api('/api/admin/finance/summary') })
  const bookings = useQuery({ queryKey: ['admin-bookings'], queryFn: () => api('/api/admin/bookings') })
  const tradeins = useQuery({ queryKey: ['admin-tradeins'], queryFn: () => api('/api/admin/tradein') })
  const listings = useQuery({ queryKey: ['admin-listings'], queryFn: () => api('/api/admin/listings') })

  const openBookings = (bookings.data?.items || []).filter((item) => item.status === 'pending').length
  const newTradeins = (tradeins.data?.items || []).filter((item) => item.status === 'new').length
  const deals = (listings.data?.items || []).filter((item) => (item.discount || 0) >= 0.12).length

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Дашборд</h1>
          <p className="muted">Ключевые показатели магазина</p>
        </div>
        <Link to="/admin/products/new" className="btn btn-primary">
          Добавить товар
        </Link>
      </div>

      <div className="summary-grid">
        <SummaryCard label="Выручка" value={price(summary.data?.revenue)} hint={`${summary.data?.salesCount || 0} продаж`} />
        <SummaryCard label="Прибыль" value={price(summary.data?.profit)} hint="после расходов" />
        <SummaryCard label="Закупки" value={price(summary.data?.purchaseCost)} hint={`${summary.data?.purchasesCount || 0} покупок`} />
        <SummaryCard label="Расходы" value={price(summary.data?.operationalExpenses)} hint="операционные" />
      </div>

      <div className="summary-grid">
        <SummaryCard label="Товары" value={summary.data?.productsCount || 0} hint={JSON.stringify(summary.data?.statuses || {})} />
        <SummaryCard label="Активные брони" value={openBookings} hint="ожидают подтверждения" />
        <SummaryCard label="Новые Trade-In" value={newTradeins} hint="заявки клиентов" />
        <SummaryCard label="Выгодные объявления" value={deals} hint="по данным парсера" />
      </div>

      <div className="quick-links">
        <Link to="/admin/bookings" className="btn btn-ghost">
          Брони
        </Link>
        <Link to="/admin/trade-ins" className="btn btn-ghost">
          Trade-In заявки
        </Link>
        <Link to="/admin/listings" className="btn btn-ghost">
          Объявления
        </Link>
        <Link to="/admin/finance" className="btn btn-ghost">
          Финансы
        </Link>
        <Link to="/admin/settings" className="btn btn-ghost">
          Настройки
        </Link>
      </div>
    </div>
  )
}
