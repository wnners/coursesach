import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import ContactLinks from '../../components/ContactLinks'
import EnvNotice from '../../components/EnvNotice'
import ThemeToggle from '../../components/ThemeToggle'
import { useAuth } from '../../lib/auth-context'

export default function PublicLayout() {
  const { user, admin, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const accountPath = admin ? '/admin' : '/account'
  const close = () => setMenuOpen(false)

  return (
    <div className="shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="brand" onClick={close}>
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
            <ThemeToggle />
            {user ? (
              <>
                <Link to={accountPath} className="muted small user-link" onClick={close}>
                  {user.name || user.email}
                </Link>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    close()
                    logout()
                  }}
                >
                  Выйти
                </button>
              </>
            ) : (
              <Link to="/login" className="btn btn-ghost" onClick={close}>
                Вход
              </Link>
            )}
            <button
              type="button"
              className="icon-btn menu-btn"
              aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
              onClick={() => setMenuOpen((value) => !value)}
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className="mobile-menu">
            <NavLink to="/" end onClick={close}>
              Главная
            </NavLink>
            <NavLink to="/catalog" onClick={close}>
              Каталог
            </NavLink>
            <NavLink to="/trade-in" onClick={close}>
              Trade-In
            </NavLink>
            <NavLink to="/gallery" onClick={close}>
              Галерея
            </NavLink>
            {user && (
              <NavLink to="/favorites" onClick={close}>
                Избранное
              </NavLink>
            )}
            {user && !admin && (
              <NavLink to="/account" onClick={close}>
                Кабинет
              </NavLink>
            )}
            {admin && (
              <NavLink to="/admin" onClick={close}>
                Админка
              </NavLink>
            )}
            {!user && (
              <NavLink to="/login" onClick={close}>
                Вход
              </NavLink>
            )}
            <div className="mobile-menu-contacts">
              <ContactLinks title="Связаться" />
            </div>
          </nav>
        )}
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
      <nav className="bottom-nav">
        <NavLink to="/" end>
          <span aria-hidden="true">⌂</span>
          <span>Главная</span>
        </NavLink>
        <NavLink to="/catalog">
          <span aria-hidden="true">▦</span>
          <span>Каталог</span>
        </NavLink>
        <NavLink to="/trade-in">
          <span aria-hidden="true">⇄</span>
          <span>Trade-In</span>
        </NavLink>
        <NavLink to="/favorites">
          <span aria-hidden="true">♥</span>
          <span>Избранное</span>
        </NavLink>
        <NavLink to="/account">
          <span aria-hidden="true">◉</span>
          <span>Кабинет</span>
        </NavLink>
      </nav>
    </div>
  )
}
