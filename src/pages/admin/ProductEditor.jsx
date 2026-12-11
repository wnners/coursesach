import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import ImagePicker from '../../components/ImagePicker'
import { api } from '../../lib/api'

const emptyForm = {
  sku: '',
  brand: '',
  model: '',
  storage: '',
  color: '',
  condition: 'good',
  batteryHealth: '',
  price: '',
  costPrice: '',
  status: 'available',
  description: '',
}

function specsToText(specs) {
  return Object.entries(specs || {})
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n')
}

function textToSpecs(text) {
  const specs = {}
  for (const line of text.split('\n')) {
    const index = line.indexOf(':')
    if (index > 0) {
      const key = line.slice(0, index).trim()
      const value = line.slice(index + 1).trim()
      if (key) specs[key] = value
    }
  }
  return specs
}

function ProductForm({ product, editing }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [form, setForm] = useState(() =>
    product
      ? {
          sku: product.sku || '',
          brand: product.brand || '',
          model: product.model || '',
          storage: product.storage || '',
          color: product.color || '',
          condition: product.condition || 'good',
          batteryHealth: product.batteryHealth ?? '',
          price: product.price ?? '',
          costPrice: product.costPrice ?? '',
          status: product.status || 'available',
          description: product.description || '',
        }
      : emptyForm,
  )
  const [images, setImages] = useState(() => product?.images || [])
  const [specsText, setSpecsText] = useState(() => specsToText(product?.specs))
  const [error, setError] = useState('')

  const save = useMutation({
    mutationFn: (body) =>
      editing
        ? api(`/api/admin/products/${id}`, { method: 'PATCH', body })
        : api('/api/admin/products', { method: 'POST', body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      navigate('/admin/products')
    },
    onError: (mutationError) => setError(mutationError.message),
  })

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function submit(event) {
    event.preventDefault()
    setError('')
    save.mutate({
      ...form,
      batteryHealth: form.batteryHealth === '' ? null : Number(form.batteryHealth),
      price: Number(form.price),
      costPrice: Number(form.costPrice || 0),
      storage: String(form.storage),
      images,
      specs: textToSpecs(specsText),
    })
  }

  return (
    <form className="card form" onSubmit={submit}>
      <div className="form-grid">
        <label>
          SKU
          <input className="input" value={form.sku} onChange={(event) => update('sku', event.target.value)} />
        </label>
        <label>
          Бренд
          <input className="input" required value={form.brand} onChange={(event) => update('brand', event.target.value)} />
        </label>
        <label>
          Модель
          <input className="input" required value={form.model} onChange={(event) => update('model', event.target.value)} />
        </label>
        <label>
          Память, ГБ
          <input className="input" required value={form.storage} onChange={(event) => update('storage', event.target.value)} />
        </label>
        <label>
          Цвет
          <input className="input" value={form.color} onChange={(event) => update('color', event.target.value)} />
        </label>
        <label>
          Состояние
          <select className="input" value={form.condition} onChange={(event) => update('condition', event.target.value)}>
            <option value="new">Новый</option>
            <option value="excellent">Отличное</option>
            <option value="good">Хорошее</option>
            <option value="fair">Удовлетворительное</option>
            <option value="broken">На запчасти</option>
          </select>
        </label>
        <label>
          АКБ, %
          <input
            className="input"
            type="number"
            value={form.batteryHealth}
            onChange={(event) => update('batteryHealth', event.target.value)}
          />
        </label>
        <label>
          Цена продажи
          <input
            className="input"
            type="number"
            required
            value={form.price}
            onChange={(event) => update('price', event.target.value)}
          />
        </label>
        <label>
          Цена закупки
          <input
            className="input"
            type="number"
            value={form.costPrice}
            onChange={(event) => update('costPrice', event.target.value)}
          />
        </label>
        <label>
          Статус
          <select className="input" value={form.status} onChange={(event) => update('status', event.target.value)}>
            <option value="available">В наличии</option>
            <option value="reserved">Забронирован</option>
            <option value="sold">Продан</option>
            <option value="hidden">Скрыт</option>
          </select>
        </label>
      </div>

      <label>
        Описание
        <textarea
          className="input"
          rows="4"
          value={form.description}
          onChange={(event) => update('description', event.target.value)}
        />
      </label>

      <label>
        Характеристики (ключ: значение, по одной на строку)
        <textarea className="input" rows="4" value={specsText} onChange={(event) => setSpecsText(event.target.value)} />
      </label>

      <div>
        <p className="label">Фотографии</p>
        <ImagePicker images={images} onChange={setImages} />
      </div>

      {error && <p className="error small">{error}</p>}
      <div className="form-actions">
        <button className="btn btn-primary" disabled={save.isPending}>
          {save.isPending ? 'Сохраняем…' : 'Сохранить'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/admin/products')}>
          Отмена
        </button>
      </div>
    </form>
  )
}

export default function ProductEditor() {
  const { id } = useParams()
  const editing = Boolean(id)
  const { data: product, isLoading, error } = useQuery({
    queryKey: ['admin-product', id],
    queryFn: () => api(`/api/admin/products/${id}`),
    enabled: editing,
  })

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>{editing ? 'Редактирование товара' : 'Новый товар'}</h1>
          <p className="muted">Фото загружаются на сервер и автоматически сжимаются</p>
        </div>
      </div>
      {editing && isLoading && <p className="muted">Загрузка…</p>}
      {editing && error && <p className="error">{error.message}</p>}
      {(!editing || product) && (
        <ProductForm key={id || 'new'} product={product} editing={editing} />
      )}
    </div>
  )
}
