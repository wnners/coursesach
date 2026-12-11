import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import StatusSelect from '../../components/StatusSelect'
import { api } from '../../lib/api'
import { date, price } from '../../lib/format'

const statuses = ['new', 'interesting', 'ignored', 'contacted']

export default function Listings() {
  const [message, setMessage] = useState('')
  const queryClient = useQueryClient()

  const listings = useQuery({
    queryKey: ['admin-listings'],
    queryFn: () => api('/api/admin/listings'),
  })
  const runs = useQuery({
    queryKey: ['parser-runs'],
    queryFn: () => api('/api/admin/parser/runs'),
  })

  const run = useMutation({
    mutationFn: () => api('/api/admin/parser/run', { method: 'POST' }),
    onSuccess: (data) => {
      if (data.queued) {
        setMessage(`Парсер запущен в очереди. Задача ${data.taskId}`)
        setTimeout(() => queryClient.invalidateQueries({ queryKey: ['parser-runs'] }), 5000)
      } else {
        setMessage(
          `Парсер выполнен: найдено ${data.found}, новых ${data.created}, выгодных ${data.deals}`,
        )
        queryClient.invalidateQueries({ queryKey: ['parser-runs'] })
        queryClient.invalidateQueries({ queryKey: ['admin-listings'] })
      }
    },
    onError: (error) => setMessage(error.message),
  })

  const update = useMutation({
    mutationFn: ({ id, status }) =>
      api(`/api/admin/listings/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-listings'] }),
  })

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Парсер объявлений</h1>
          <p className="muted">OLX и другие площадки через Celery + Playwright</p>
        </div>
        <button className="btn btn-primary" onClick={() => run.mutate()} disabled={run.isPending}>
          {run.isPending ? 'Запускаем…' : 'Запустить парсер'}
        </button>
      </div>
      {message && <p className="notice">{message}</p>}

      <div className="listings-grid">
        {(listings.data?.items || []).map((listing) => (
          <article key={listing.id} className="card listing">
            <div className="listing-head">
              {listing.image && <img src={listing.image} alt="" />}
              <div>
                <a href={listing.url} target="_blank" rel="noreferrer" className="link">
                  {listing.title}
                </a>
                <div className="muted small">
                  {listing.location} · {date(listing.parsedAt)}
                </div>
              </div>
            </div>
            <div className="listing-row">
              <strong>{price(listing.price)}</strong>
              {listing.discount != null && (
                <span className={listing.discount >= 0.12 ? 'badge badge-accent' : 'badge badge-muted'}>
                  {listing.discount >= 0 ? '-' : '+'}
                  {Math.abs(Math.round(listing.discount * 100))}%
                </span>
              )}
            </div>
            <div className="muted small">
              {listing.matchedModel ? `Рынок: ${price(listing.marketPrice)}` : 'Модель не сопоставлена'}
            </div>
            <StatusSelect
              value={listing.status}
              options={statuses}
              disabled={update.isPending}
              onChange={(status) => update.mutate({ id: listing.id, status })}
            />
          </article>
        ))}
      </div>
      {listings.isLoading && <p className="muted">Загрузка…</p>}
      {!listings.isLoading && (listings.data?.items || []).length === 0 && (
        <p className="muted">Объявлений пока нет. Запустите парсер или добавьте поиски в настройках.</p>
      )}

      <h2 className="section">История запусков</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Старт</th>
              <th>Статус</th>
              <th>Найдено</th>
              <th>Новых</th>
              <th>Ошибки</th>
            </tr>
          </thead>
          <tbody>
            {(runs.data?.items || []).map((item) => (
              <tr key={item.id}>
                <td>{item.startedAtIso ? date(item.startedAtIso) : date(item.startedAt)}</td>
                <td>{item.status}</td>
                <td>{item.found ?? 0}</td>
                <td>{item.created ?? 0}</td>
                <td className="small">{(item.errors || []).join('; ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
