import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="container section">
      <h1>404</h1>
      <p className="muted">Страница не найдена.</p>
      <Link to="/" className="btn btn-ghost">
        На главную
      </Link>
    </div>
  )
}
