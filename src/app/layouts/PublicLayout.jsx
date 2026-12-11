import { Link, NavLink, Outlet } from 'react-router-dom'
import ContactLinks from '../../components/ContactLinks'
import EnvNotice from '../../components/EnvNotice'
import { useAuth } from '../../lib/auth-context'

export default function PublicLayout() {
  const { user, admin, logout } = useAuth()
  const accountPath = admin ? '/admin' : '/account'

  return (
    <div className="shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="brand">
            <span className="brand-mark">i</span>
            <span>iStore Trade</span>
          </Link>
          <nav className="nav">
            <NavLink to="/catalog">Каталог</NavLink>
            <NavLink to="/trade-in">Trade-In</NavLink>
            <NavLink to="/gallery">Галерея</NavLink>
            {user && <NavLink to="/favorites">Избранное</NavLink>}
            {user && !admin && <NavLink to="/account">Кабинет</NavLink>}
            {admin && <NavLink to="/admin">Админка</NavLink>}
          </nav>
          <div className="topbar-actions">
            {user ? (
              <>
                <Link to={accountPath} className="muted small user-link">
                  {user.name || user.email}
                </Link>
                <button type="button" className="btn btn-ghost" onClick={logout}>
                  Выйти
                </button>
              </>
            ) : (
              <Link to="/login" className="btn btn-ghost">
                Вход
              </Link>
            )}
          </div>
        </div>
      </header>
      <EnvNotice />
      <main className="main">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <strong>iStore Trade · Астана</strong>
            <div className="muted small">Покупка, продажа и Trade-In смартфонов</div>
          </div>
          <ContactLinks title="Связаться" />
        </div>
      </footer>
    </div>
  )
}
