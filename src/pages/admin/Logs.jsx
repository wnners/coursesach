import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { date } from '../../lib/format'

export default function Logs() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-logs'],
    queryFn: () => api('/api/admin/logs'),
  })

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Логи</h1>
          <p className="muted">Действия администраторов и события API</p>
        </div>
      </div>

      {isLoading && <p className="muted">Загрузка…</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th>Действие</th>
              <th>Объект</th>
              <th>ID</th>
              <th>Пользователь</th>
              <th>Данные</th>
            </tr>
          </thead>
          <tbody>
            {(data?.items || []).map((item) => (
              <tr key={item.id}>
                <td className="small">{date(item.createdAt)}</td>
                <td>{item.action}</td>
                <td>{item.entity}</td>
                <td className="small">{item.entityId || '—'}</td>
                <td className="small">{item.email || item.userId || 'system'}</td>
                <td className="small mono log-payload">{JSON.stringify(item.payload || {})}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!isLoading && (data?.items || []).length === 0 && <p className="muted">Логов пока нет.</p>}
    </div>
  )
}
