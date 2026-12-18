import { NavLink, Outlet } from 'react-router-dom'
import EnvNotice from '../../components/EnvNotice'
import ThemeToggle from '../../components/ThemeToggle'

const links = [
  { to: '/admin', label: 'Дашборд', end: true },
  { to: '/admin/products', label: 'Товары' },
  { to: '/admin/bookings', label: 'Брони' },
  { to: '/admin/trade-ins', label: 'Trade-In' },
  { to: '/admin/listings', label: 'Парсер' },
  { to: '/admin/finance', label: 'Финансы' },
  { to: '/admin/settings', label: 'Настройки' },
  { to: '/admin/logs', label: 'Логи' },
]

export default function AdminLayout() {
  return (
    <div className="admin">
      <aside className="admin-side">
        <NavLink to="/" className="brand admin-brand">
          <span className="brand-mark">i</span>
          <span>Управление</span>
        </NavLink>
        <nav className="admin-nav">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <ThemeToggle />
      </aside>
      <section className="admin-content">
        <EnvNotice />
        <Outlet />
      </section>
    </div>
  )
}
