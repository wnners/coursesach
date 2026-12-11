import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../lib/api'
import { price } from '../../lib/format'

const emptyModel = {
  brand: 'Apple',
  model: '',
  storage: '128',
  basePrice: '',
  storage2: '256',
  basePrice2: '',
  storage3: '',
  basePrice3: '',
}

const emptySearch = { name: '', platform: 'olx', url: '', enabled: true }

function TelegramSection() {
  const { data } = useQuery({
    queryKey: ['telegram-health'],
    queryFn: () => api('/api/bot/telegram/health'),
  })

  return (
    <section className="card form">
      <h2>Telegram</h2>
      <p className="muted small">
        {data?.enabled
          ? `Telegram активен · ${data.subscribers} подписчиков · WhatsApp ${data.whatsapp ? 'подключён' : 'не настроен'}`
          : 'Telegram не настроен: добавьте TELEGRAM_BOT_TOKEN в backend/.env'}
      </p>
    </section>
  )
}

function ModelsSection() {
  const [model, setModel] = useState(emptyModel)
  const [message, setMessage] = useState('')
  const queryClient = useQueryClient()
  const { data } = useQuery({
    queryKey: ['valuation-models'],
    queryFn: () => api('/api/admin/valuation-models'),
  })

  const save = useMutation({
    mutationFn: () => {
      const prices = {}
      if (model.storage && model.basePrice) prices[model.storage] = Number(model.basePrice)
      if (model.storage2 && model.basePrice2) prices[model.storage2] = Number(model.basePrice2)
      if (model.storage3 && model.basePrice3) prices[model.storage3] = Number(model.basePrice3)
      const existing = (data?.items || []).find(
        (item) => item.brand === model.brand && item.model === model.model,
      )
      if (existing) {
        return api(`/api/admin/valuation-models/${existing.id}`, {
          method: 'PATCH',
          body: { prices: { ...existing.prices, ...prices } },
        })
      }
      return api('/api/admin/valuation-models', {
        method: 'POST',
        body: { brand: model.brand, model: model.model, prices },
      })
    },
    onSuccess: () => {
      setModel(emptyModel)
      setMessage('Модель сохранена')
      queryClient.invalidateQueries({ queryKey: ['valuation-models'] })
    },
    onError: (error) => setMessage(error.message),
  })

  const remove = useMutation({
    mutationFn: (id) => api(`/api/admin/valuation-models/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['valuation-models'] }),
  })

  return (
    <section className="card form section">
      <h2>Модели и базовые цены</h2>
      <p className="muted small">Используются калькулятором Trade-In и парсером для сравнения цен</p>
      {message && <p className="notice">{message}</p>}
      <div className="form-grid">
        <label>
          Бренд
          <input className="input" value={model.brand} onChange={(event) => setModel({ ...model, brand: event.target.value })} />
        </label>
        <label>
          Модель
          <input className="input" placeholder="iPhone 13" value={model.model} onChange={(event) => setModel({ ...model, model: event.target.value })} />
        </label>
        <label>
          Память 1
          <input className="input" value={model.storage} onChange={(event) => setModel({ ...model, storage: event.target.value })} />
        </label>
        <label>
          Цена 1
          <input className="input" type="number" value={model.basePrice} onChange={(event) => setModel({ ...model, basePrice: event.target.value })} />
        </label>
        <label>
          Память 2
          <input className="input" value={model.storage2} onChange={(event) => setModel({ ...model, storage2: event.target.value })} />
        </label>
        <label>
          Цена 2
          <input className="input" type="number" value={model.basePrice2} onChange={(event) => setModel({ ...model, basePrice2: event.target.value })} />
        </label>
        <label>
          Память 3
          <input className="input" value={model.storage3} onChange={(event) => setModel({ ...model, storage3: event.target.value })} />
        </label>
        <label>
          Цена 3
          <input className="input" type="number" value={model.basePrice3} onChange={(event) => setModel({ ...model, basePrice3: event.target.value })} />
        </label>
      </div>
      <button className="btn btn-primary" onClick={() => save.mutate()} disabled={save.isPending}>
        Сохранить модель
      </button>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Бренд</th>
              <th>Модель</th>
              <th>Цены</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(data?.items || []).map((item) => (
              <tr key={item.id}>
                <td>{item.brand}</td>
                <td>{item.model}</td>
                <td>
                  {Object.entries(item.prices || {})
                    .map(([storage, value]) => `${storage} ГБ — ${price(value)}`)
                    .join(', ')}
                </td>
                <td>
                  <button type="button" className="link small danger" onClick={() => remove.mutate(item.id)}>
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function SearchesForm({ initial }) {
  const [searches, setSearches] = useState(initial)
  const [search, setSearch] = useState(emptySearch)
  const [message, setMessage] = useState('')

  const save = useMutation({
    mutationFn: () => api('/api/admin/settings/searches', { method: 'PATCH', body: { value: searches } }),
    onSuccess: () => setMessage('Поиски сохранены'),
    onError: (error) => setMessage(error.message),
  })

  function add() {
    if (!search.url) return
    setSearches([...searches, { ...search, name: search.name || search.url }])
    setSearch(emptySearch)
  }

  return (
    <>
      {message && <p className="notice">{message}</p>}
      <div className="form-grid">
        <label>
          Название
          <input className="input" value={search.name} onChange={(event) => setSearch({ ...search, name: event.target.value })} />
        </label>
        <label>
          Площадка
          <select className="input" value={search.platform} onChange={(event) => setSearch({ ...search, platform: event.target.value })}>
            <option value="olx">OLX</option>
          </select>
        </label>
        <label className="span-2">
          URL выдачи
          <input className="input" value={search.url} onChange={(event) => setSearch({ ...search, url: event.target.value })} />
        </label>
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={add}>
          Добавить поиск
        </button>
        <button type="button" className="btn btn-primary" onClick={() => save.mutate()} disabled={save.isPending}>
          Сохранить поиски
        </button>
      </div>
      <ul className="search-list">
        {searches.map((item, index) => (
          <li key={`${item.url}-${index}`}>
            <div>
              <strong>{item.name}</strong>
              <div className="muted small">
                {item.platform} · {item.url}
              </div>
            </div>
            <button
              type="button"
              className="link small danger"
              onClick={() => setSearches(searches.filter((_, position) => position !== index))}
            >
              Удалить
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function SearchesSection() {
  const { data } = useQuery({
    queryKey: ['searches-settings'],
    queryFn: () => api('/api/admin/settings/searches'),
  })

  return (
    <section className="card form section">
      <h2>Поиски парсера</h2>
      <p className="muted small">Ссылки на выдачу площадок. Каждый поиск проверяется Celery Beat по расписанию.</p>
      {data && <SearchesForm key={JSON.stringify(data.value || [])} initial={data.value || []} />}
    </section>
  )
}

function ValuationForm({ initial }) {
  const [valuation, setValuation] = useState(() => JSON.stringify(initial || {}, null, 2))
  const [message, setMessage] = useState('')

  const save = useMutation({
    mutationFn: () =>
      api('/api/admin/settings/valuation', {
        method: 'PATCH',
        body: { value: JSON.parse(valuation) },
      }),
    onSuccess: () => setMessage('Коэффициенты сохранены'),
    onError: (error) => setMessage(error.message),
  })

  return (
    <>
      <p className="muted small">
        Расширенная настройка формулы Trade-In. Пустой объект означает использование стандартных коэффициентов.
      </p>
      {message && <p className="notice">{message}</p>}
      <textarea className="input mono" rows="12" value={valuation} onChange={(event) => setValuation(event.target.value)} />
      <button className="btn btn-primary" onClick={() => save.mutate()} disabled={save.isPending}>
        Сохранить коэффициенты
      </button>
    </>
  )
}

function ValuationSection() {
  const { data } = useQuery({
    queryKey: ['valuation-settings'],
    queryFn: () => api('/api/admin/settings/valuation'),
  })

  return (
    <section className="card form section">
      <h2>Коэффициенты оценки</h2>
      {data && <ValuationForm key={JSON.stringify(data.value || {})} initial={data.value} />}
    </section>
  )
}

function ImportSection() {
  const [message, setMessage] = useState('')
  const queryClient = useQueryClient()

  const run = useMutation({
    mutationFn: () => api('/api/admin/valuation/import', { method: 'POST' }),
    onSuccess: (result) => {
      setMessage(
        `Импортировано: создано ${result.created}, обновлено ${result.updated}, моделей ${result.total}`,
      )
      queryClient.invalidateQueries({ queryKey: ['valuation-models'] })
      queryClient.invalidateQueries({ queryKey: ['valuation-settings'] })
      queryClient.invalidateQueries({ queryKey: ['tradein-models'] })
    },
    onError: (error) => setMessage(error.message),
  })

  return (
    <section className="card form section">
      <h2>Прайс оценки</h2>
      <p className="muted small">
        Загружает цены и коэффициенты из backend/data/valuation.json и обновляет существующие модели.
      </p>
      {message && <p className="notice">{message}</p>}
      <button className="btn btn-primary" onClick={() => run.mutate()} disabled={run.isPending}>
        {run.isPending ? 'Импортируем…' : 'Импортировать прайс'}
      </button>
    </section>
  )
}

export default function Settings() {
  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Настройки</h1>
          <p className="muted">Прайс оценки, парсер и Telegram</p>
        </div>
      </div>
      <TelegramSection />
      <ImportSection />
      <ModelsSection />
      <SearchesSection />
      <ValuationSection />
    </div>
  )
}
