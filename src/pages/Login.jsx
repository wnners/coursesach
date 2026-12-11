import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth-context'

export default function Login() {
  const { user, admin, login, register, googleLogin } = useAuth()
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', username: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()

  const providers = useQuery({
    queryKey: ['auth-providers'],
    queryFn: () => api('/api/auth/providers'),
  })

  if (user && admin) return <Navigate to={location.state?.from || '/admin'} replace />

  const googleError = params.get('error') === 'google'

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result =
        mode === 'login'
          ? await login(form.username, form.password)
          : await register(form.name, form.email, form.password, form.phone)
      navigate(location.state?.from || (result?.admin ? '/admin' : '/'))
    } catch (authError) {
      setError(authError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container section auth-wrap">
      <form className="card form auth-card" onSubmit={submit}>
        <h1>{mode === 'login' ? 'Вход' : 'Регистрация'}</h1>
        <div className="auth-tabs">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => setMode('login')}
          >
            Вход
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => setMode('register')}
          >
            Регистрация
          </button>
        </div>

        {mode === 'login' ? (
          <>
            <input
              className="input"
              autoComplete="username"
              placeholder="Email или логин"
              required
              value={form.username}
              onChange={(event) => update('username', event.target.value)}
            />
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              placeholder="Пароль"
              required
              value={form.password}
              onChange={(event) => update('password', event.target.value)}
            />
          </>
        ) : (
          <>
            <input
              className="input"
              autoComplete="name"
              placeholder="Имя"
              required
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
            />
            <input
              className="input"
              type="email"
              autoComplete="email"
              placeholder="Email"
              required
              value={form.email}
              onChange={(event) => update('email', event.target.value)}
            />
            <input
              className="input"
              type="tel"
              autoComplete="tel"
              placeholder="Телефон (необязательно)"
              value={form.phone}
              onChange={(event) => update('phone', event.target.value)}
            />
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              placeholder="Пароль (от 6 символов)"
              required
              minLength={6}
              value={form.password}
              onChange={(event) => update('password', event.target.value)}
            />
          </>
        )}

        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Подождите…' : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
        </button>

        {providers.data?.google ? (
          <button type="button" className="btn btn-ghost" onClick={googleLogin}>
            Продолжить с Google
          </button>
        ) : (
          <p className="muted small">Google-вход пока не настроен.</p>
        )}

        {(error || googleError) && (
          <p className="error small">{error || 'Не удалось войти через Google.'}</p>
        )}
      </form>
    </div>
  )
}
