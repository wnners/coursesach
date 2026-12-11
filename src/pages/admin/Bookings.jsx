import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import StatusSelect from '../../components/StatusSelect'
import { api } from '../../lib/api'
import { date } from '../../lib/format'

const statuses = ['pending', 'confirmed', 'cancelled', 'expired']

export default function Bookings() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['admin-bookings'],
    queryFn: () => api('/api/admin/bookings'),
  })

  const update = useMutation({
    mutationFn: ({ id, status }) =>
      api(`/api/admin/bookings/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
    },
  })

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Брони</h1>
          <p className="muted">Заявки на резерв устройств</p>
        </div>
      </div>

      {isLoading && <p className="muted">Загрузка…</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th>Клиент</th>
              <th>Телефон</th>
              <th>Товар</th>
              <th>Истекает</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {(data?.items || []).map((booking) => (
              <tr key={booking.id}>
                <td>{date(booking.createdAt)}</td>
                <td>{booking.name}</td>
                <td>{booking.phone}</td>
                <td className="small">{booking.productId}</td>
                <td>{date(booking.expiresAt)}</td>
                <td>
                  <StatusSelect
                    value={booking.status}
                    options={statuses}
                    disabled={update.isPending}
                    onChange={(status) => update.mutate({ id: booking.id, status })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!isLoading && (data?.items || []).length === 0 && <p className="muted">Броней пока нет.</p>}
    </div>
  )
}
