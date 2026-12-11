import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import StatusSelect from '../../components/StatusSelect'
import { api } from '../../lib/api'
import { date, price } from '../../lib/format'

const statuses = ['new', 'evaluated', 'accepted', 'rejected', 'converted']

function TradeInRow({ request, onUpdate, busy }) {
  const [finalPrice, setFinalPrice] = useState(request.finalPrice ?? '')

  return (
    <tr>
      <td>
        {date(request.createdAt)}
        {request.code && <div className="muted small">№{request.code}</div>}
      </td>
      <td>
        <strong>
          {request.device?.brand} {request.device?.model}
        </strong>
        <div className="muted small">
          {request.device?.storage} ГБ · {request.device?.condition}
        </div>
      </td>
      <td>{price(request.estimate, request.currency)}</td>
      <td>
        {request.name || '—'}
        <div className="muted small">{request.phone}</div>
      </td>
      <td>
        <input
          className="input input-compact"
          type="number"
          placeholder="Финальная"
          value={finalPrice}
          onChange={(event) => setFinalPrice(event.target.value)}
        />
      </td>
      <td>
        <StatusSelect
          value={request.status}
          options={statuses}
          disabled={busy}
          onChange={(status) =>
            onUpdate({
              id: request.id,
              status,
              finalPrice: finalPrice === '' ? undefined : Number(finalPrice),
            })
          }
        />
      </td>
    </tr>
  )
}

export default function TradeIns() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['admin-tradeins'],
    queryFn: () => api('/api/admin/tradein'),
  })

  const update = useMutation({
    mutationFn: ({ id, ...body }) => api(`/api/admin/tradein/${id}`, { method: 'PATCH', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-tradeins'] }),
  })

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Trade-In</h1>
          <p className="muted">Заявки на оценку устройств</p>
        </div>
      </div>

      {isLoading && <p className="muted">Загрузка…</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th>Устройство</th>
              <th>Оценка</th>
              <th>Клиент</th>
              <th>Финальная цена</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {(data?.items || []).map((request) => (
              <TradeInRow
                key={request.id}
                request={request}
                busy={update.isPending}
                onUpdate={(body) => update.mutate(body)}
              />
            ))}
          </tbody>
        </table>
      </div>
      {!isLoading && (data?.items || []).length === 0 && <p className="muted">Заявок пока нет.</p>}
    </div>
  )
}
