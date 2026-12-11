import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import ContactLinks from '../components/ContactLinks'
import { api } from '../lib/api'
import { price } from '../lib/format'

const conditions = [
  ['ideal', 'Идеальное'],
  ['good', 'Хорошее'],
  ['fair', 'Удовлетворительное'],
]

const screens = [
  ['none', 'Без повреждений'],
  ['light_scratches', 'Лёгкие царапины'],
  ['deep_scratches', 'Глубокие царапины'],
  ['cracked', 'Разбит'],
]

const bodies = [
  ['none', 'Без повреждений'],
  ['scuffs', 'Потёртости'],
  ['dents', 'Вмятины'],
  ['cracked_back', 'Разбита задняя крышка'],
]

const initial = {
  brand: '',
  model: '',
  storage: '',
  condition: 'good',
  batteryHealth: 100,
  screenDamage: 'none',
  bodyDamage: 'none',
  waterDamage: false,
  functional: true,
}

export default function TradeIn() {
  const [device, setDevice] = useState(initial)
  const [contact, setContact] = useState({ name: '', phone: '', comment: '' })
  const [result, setResult] = useState(null)
  const [message, setMessage] = useState('')

  const { data: models, isError: modelsError } = useQuery({
    queryKey: ['tradein-models'],
    queryFn: () => api('/api/tradein/models'),
  })

  const brands = useMemo(
    () => [...new Set((models?.items || []).map((item) => item.brand))],
    [models],
  )

  const modelsForBrand = useMemo(
    () => (models?.items || []).filter((item) => item.brand === device.brand),
    [models, device.brand],
  )

  const selectedModel = modelsForBrand.find((item) => item.model === device.model)
  const storages = Object.keys(selectedModel?.prices || {})

  const estimate = useMutation({
    mutationFn: () => api('/api/tradein/estimate', { method: 'POST', body: device }),
    onSuccess: (data) => {
      setResult(data)
      setMessage('')
    },
    onError: (error) => {
      setResult(null)
      setMessage(error.message)
    },
  })

  const request = useMutation({
    mutationFn: () =>
      api('/api/tradein/requests', { method: 'POST', body: { ...device, ...contact } }),
    onSuccess: (data) => {
      setMessage(
        `Заявка №${data.code} принята. Напишите или позвоните по контактам ниже — финальную сумму подтвердим после осмотра.`,
      )
      setContact({ name: '', phone: '', comment: '' })
    },
    onError: (error) => setMessage(error.message),
  })

  function update(field, value) {
    setDevice((current) => {
      const next = { ...current, [field]: value }
      if (field === 'brand') {
        next.model = ''
        next.storage = ''
      }
      if (field === 'model') next.storage = ''
      return next
    })
    setResult(null)
  }

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Trade-In</h1>
          <p className="muted">Предварительная оценка по вашему устройству</p>
        </div>
      </div>

      {modelsError && (
        <p className="notice">Не удалось загрузить прайс: проверьте подключение к Firebase.</p>
      )}
      {!modelsError && !models?.items.length && (
        <p className="notice">Прайс оценки ещё не настроен.</p>
      )}

      <div className="tradein-grid">
        <form
          className="card form"
          onSubmit={(event) => {
            event.preventDefault()
            estimate.mutate()
          }}
        >
          <label>
            Бренд
            <select className="input" value={device.brand} onChange={(event) => update('brand', event.target.value)}>
              <option value="">Выберите бренд</option>
              {brands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
          </label>
          <label>
            Модель
            <select
              className="input"
              value={device.model}
              disabled={!modelsForBrand.length}
              onChange={(event) => update('model', event.target.value)}
            >
              <option value="">Выберите модель</option>
              {modelsForBrand.map((item) => (
                <option key={item.id} value={item.model}>
                  {item.model}
                </option>
              ))}
            </select>
          </label>
          <label>
            Память
            <select
              className="input"
              value={device.storage}
              disabled={!storages.length}
              onChange={(event) => update('storage', event.target.value)}
            >
              <option value="">Выберите память</option>
              {storages.map((storage) => (
                <option key={storage} value={storage}>
                  {storage} ГБ
                </option>
              ))}
            </select>
          </label>
          <label>
            Состояние
            <select
              className="input"
              value={device.condition}
              onChange={(event) => update('condition', event.target.value)}
            >
              {conditions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Износ аккумулятора, %
            <input
              className="input"
              type="number"
              min="0"
              max="100"
              value={device.batteryHealth}
              onChange={(event) => update('batteryHealth', Number(event.target.value))}
            />
          </label>
          <label>
            Экран
            <select
              className="input"
              value={device.screenDamage}
              onChange={(event) => update('screenDamage', event.target.value)}
            >
              {screens.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Корпус
            <select
              className="input"
              value={device.bodyDamage}
              onChange={(event) => update('bodyDamage', event.target.value)}
            >
              {bodies.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={device.waterDamage}
              onChange={(event) => update('waterDamage', event.target.checked)}
            />
            Попадала в воду
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={!device.functional}
              onChange={(event) => update('functional', !event.target.checked)}
            />
            Есть неисправности
          </label>
          <button className="btn btn-primary" disabled={estimate.isPending}>
            {estimate.isPending ? 'Считаем…' : 'Рассчитать'}
          </button>
          {message && <p className="notice">{message}</p>}
        </form>

        <aside className="card estimate">
          <h3>Предварительная оценка</h3>
          {result ? (
            <>
              <div className="estimate-range">
                <span className="muted small">Ориентировочно</span>
                <strong className="estimate-value">
                  от {price(result.rangeLow, result.currency)} до {price(result.rangeHigh, result.currency)}
                </strong>
              </div>
              <p className="muted small">База по прайсу: {price(result.basePrice, result.currency)}</p>
              <p className="warning-box">
                Предварительная оценка. Финальная сумма зависит от комплекта (коробка/чек) и
                региона версии (SIM / eSIM).
              </p>
            </>
          ) : (
            <p className="muted">Заполните данные устройства и нажмите «Рассчитать».</p>
          )}

          <h4>Оставить заявку</h4>
          <div className="form">
            <input
              className="input"
              placeholder="Имя"
              value={contact.name}
              onChange={(event) => setContact({ ...contact, name: event.target.value })}
            />
            <input
              className="input"
              placeholder="Телефон"
              required
              value={contact.phone}
              onChange={(event) => setContact({ ...contact, phone: event.target.value })}
            />
            <textarea
              className="input"
              rows="2"
              placeholder="Комментарий"
              value={contact.comment}
              onChange={(event) => setContact({ ...contact, comment: event.target.value })}
            />
            <button
              type="button"
              className="btn btn-accent"
              disabled={!result || !contact.phone || request.isPending}
              onClick={() => request.mutate()}
            >
              {request.isPending ? 'Отправляем…' : 'Отправить заявку'}
            </button>
          </div>

          <ContactLinks title="Связаться со мной напрямую" />
        </aside>
      </div>
    </div>
  )
}
