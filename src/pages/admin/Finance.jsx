import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import SummaryCard from '../../components/SummaryCard'
import { api } from '../../lib/api'
import { date, price } from '../../lib/format'

const today = new Date().toISOString().slice(0, 10)

const emptyPurchase = {
  date: today,
  brand: '',
  model: '',
  storage: '',
  buyPrice: '',
  repair: '',
  source: 'olx',
  sellerPhone: '',
}

const emptySale = {
  date: today,
  productId: '',
  brand: '',
  model: '',
  storage: '',
  sellPrice: '',
  costPrice: '',
  paymentMethod: '',
}

const emptyExpense = { date: today, category: 'ads', amount: '', comment: '' }

export default function Finance() {
  const [purchase, setPurchase] = useState(emptyPurchase)
  const [sale, setSale] = useState(emptySale)
  const [expense, setExpense] = useState(emptyExpense)
  const [message, setMessage] = useState('')
  const queryClient = useQueryClient()

  const summary = useQuery({ queryKey: ['finance-summary'], queryFn: () => api('/api/admin/finance/summary') })
  const purchases = useQuery({ queryKey: ['purchases'], queryFn: () => api('/api/admin/purchases') })
  const sales = useQuery({ queryKey: ['sales'], queryFn: () => api('/api/admin/sales') })
  const expenses = useQuery({ queryKey: ['expenses'], queryFn: () => api('/api/admin/expenses') })
  const products = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => api('/api/admin/products?status=all'),
  })

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ['finance-summary'] })
    queryClient.invalidateQueries({ queryKey: ['purchases'] })
    queryClient.invalidateQueries({ queryKey: ['sales'] })
    queryClient.invalidateQueries({ queryKey: ['expenses'] })
    queryClient.invalidateQueries({ queryKey: ['admin-products'] })
  }

  function selectProduct(productId) {
    const product = (products.data?.items || []).find((item) => item.id === productId)
    if (!product) {
      setSale({ ...emptySale, date: sale.date })
      return
    }
    setSale({
      ...sale,
      productId,
      brand: product.brand || '',
      model: product.model || '',
      storage: product.storage || '',
      costPrice: product.costPrice ?? '',
    })
  }

  const createPurchase = useMutation({
    mutationFn: () =>
      api('/api/admin/purchases', {
        method: 'POST',
        body: {
          ...purchase,
          buyPrice: Number(purchase.buyPrice),
          expenses: purchase.repair ? { repair: Number(purchase.repair) } : {},
          seller: { phone: purchase.sellerPhone },
        },
      }),
    onSuccess: () => {
      setPurchase(emptyPurchase)
      setMessage('Покупка сохранена')
      refresh()
    },
    onError: (error) => setMessage(error.message),
  })

  const createSale = useMutation({
    mutationFn: () =>
      api('/api/admin/sales', {
        method: 'POST',
        body: {
          ...sale,
          sellPrice: Number(sale.sellPrice),
          costPrice: Number(sale.costPrice || 0),
        },
      }),
    onSuccess: (data) => {
      setSale(emptySale)
      setMessage(`Продажа сохранена. Прибыль: ${price(data.profit)}`)
      refresh()
    },
    onError: (error) => setMessage(error.message),
  })

  const createExpense = useMutation({
    mutationFn: () =>
      api('/api/admin/expenses', {
        method: 'POST',
        body: { ...expense, amount: Number(expense.amount) },
      }),
    onSuccess: () => {
      setExpense(emptyExpense)
      setMessage('Расход сохранён')
      refresh()
    },
    onError: (error) => setMessage(error.message),
  })

  const remove = useMutation({
    mutationFn: ({ collection, id }) => api(`/api/admin/${collection}/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setMessage('Удалено')
      refresh()
    },
  })

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>Финансы</h1>
          <p className="muted">Покупки, продажи, расходы и прибыль</p>
        </div>
      </div>
      {message && <p className="notice">{message}</p>}

      <div className="summary-grid">
        <SummaryCard label="Выручка" value={price(summary.data?.revenue)} />
        <SummaryCard label="Себестоимость закупок" value={price(summary.data?.purchaseCost)} />
        <SummaryCard label="Операционные расходы" value={price(summary.data?.operationalExpenses)} />
        <SummaryCard label="Прибыль" value={price(summary.data?.profit)} />
      </div>

      <div className="finance-grid">
        <form
          className="card form"
          onSubmit={(event) => {
            event.preventDefault()
            createPurchase.mutate()
          }}
        >
          <h3>Новая покупка</h3>
          <div className="form-grid">
            <label>
              Дата
              <input className="input" type="date" value={purchase.date} onChange={(event) => setPurchase({ ...purchase, date: event.target.value })} />
            </label>
            <label>
              Бренд
              <input className="input" required value={purchase.brand} onChange={(event) => setPurchase({ ...purchase, brand: event.target.value })} />
            </label>
            <label>
              Модель
              <input className="input" required value={purchase.model} onChange={(event) => setPurchase({ ...purchase, model: event.target.value })} />
            </label>
            <label>
              Память
              <input className="input" value={purchase.storage} onChange={(event) => setPurchase({ ...purchase, storage: event.target.value })} />
            </label>
            <label>
              Цена закупки
              <input className="input" type="number" required value={purchase.buyPrice} onChange={(event) => setPurchase({ ...purchase, buyPrice: event.target.value })} />
            </label>
            <label>
              Ремонт
              <input className="input" type="number" value={purchase.repair} onChange={(event) => setPurchase({ ...purchase, repair: event.target.value })} />
            </label>
            <label>
              Источник
              <input className="input" value={purchase.source} onChange={(event) => setPurchase({ ...purchase, source: event.target.value })} />
            </label>
            <label>
              Телефон продавца
              <input className="input" value={purchase.sellerPhone} onChange={(event) => setPurchase({ ...purchase, sellerPhone: event.target.value })} />
            </label>
          </div>
          <button className="btn btn-primary" disabled={createPurchase.isPending}>
            Сохранить покупку
          </button>
        </form>

        <form
          className="card form"
          onSubmit={(event) => {
            event.preventDefault()
            createSale.mutate()
          }}
        >
          <h3>Новая продажа</h3>
          <div className="form-grid">
            <label className="span-2">
              Товар из каталога
              <select className="input" value={sale.productId} onChange={(event) => selectProduct(event.target.value)}>
                <option value="">Без привязки к каталогу</option>
                {(products.data?.items || []).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.brand} {item.model} {item.storage} · {item.status}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Дата
              <input className="input" type="date" value={sale.date} onChange={(event) => setSale({ ...sale, date: event.target.value })} />
            </label>
            <label>
              Бренд
              <input className="input" value={sale.brand} onChange={(event) => setSale({ ...sale, brand: event.target.value })} />
            </label>
            <label>
              Модель
              <input className="input" value={sale.model} onChange={(event) => setSale({ ...sale, model: event.target.value })} />
            </label>
            <label>
              Память
              <input className="input" value={sale.storage} onChange={(event) => setSale({ ...sale, storage: event.target.value })} />
            </label>
            <label>
              Цена продажи
              <input className="input" type="number" required value={sale.sellPrice} onChange={(event) => setSale({ ...sale, sellPrice: event.target.value })} />
            </label>
            <label>
              Себестоимость
              <input className="input" type="number" value={sale.costPrice} onChange={(event) => setSale({ ...sale, costPrice: event.target.value })} />
            </label>
            <label>
              Оплата
              <input className="input" value={sale.paymentMethod} onChange={(event) => setSale({ ...sale, paymentMethod: event.target.value })} />
            </label>
          </div>
          <button className="btn btn-primary" disabled={createSale.isPending}>
            Сохранить продажу
          </button>
        </form>

        <form
          className="card form"
          onSubmit={(event) => {
            event.preventDefault()
            createExpense.mutate()
          }}
        >
          <h3>Новый расход</h3>
          <div className="form-grid">
            <label>
              Дата
              <input className="input" type="date" value={expense.date} onChange={(event) => setExpense({ ...expense, date: event.target.value })} />
            </label>
            <label>
              Категория
              <select className="input" value={expense.category} onChange={(event) => setExpense({ ...expense, category: event.target.value })}>
                <option value="ads">Реклама</option>
                <option value="delivery">Доставка</option>
                <option value="repair">Ремонт</option>
                <option value="tools">Инструменты</option>
                <option value="other">Другое</option>
              </select>
            </label>
            <label>
              Сумма
              <input className="input" type="number" required value={expense.amount} onChange={(event) => setExpense({ ...expense, amount: event.target.value })} />
            </label>
            <label>
              Комментарий
              <input className="input" value={expense.comment} onChange={(event) => setExpense({ ...expense, comment: event.target.value })} />
            </label>
          </div>
          <button className="btn btn-primary" disabled={createExpense.isPending}>
            Сохранить расход
          </button>
        </form>
      </div>

      <h2 className="section">Покупки</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th>Устройство</th>
              <th>Закупка</th>
              <th>Ремонт</th>
              <th>Источник</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(purchases.data?.items || []).map((item) => (
              <tr key={item.id}>
                <td>{item.date}</td>
                <td>
                  {item.brand} {item.model} {item.storage}
                </td>
                <td>{price(item.buyPrice)}</td>
                <td>{price(item.expenses?.repair)}</td>
                <td>{item.source}</td>
                <td>
                  <button
                    type="button"
                    className="link small danger"
                    onClick={() => remove.mutate({ collection: 'purchases', id: item.id })}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="section">Продажи</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th>Устройство</th>
              <th>Продажа</th>
              <th>Себестоимость</th>
              <th>Прибыль</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(sales.data?.items || []).map((item) => (
              <tr key={item.id}>
                <td>{item.date}</td>
                <td>
                  {item.brand} {item.model} {item.storage}
                </td>
                <td>{price(item.sellPrice)}</td>
                <td>{price(item.cost)}</td>
                <td className={item.profit >= 0 ? 'profit' : 'loss'}>{price(item.profit)}</td>
                <td>
                  <button
                    type="button"
                    className="link small danger"
                    onClick={() => remove.mutate({ collection: 'sales', id: item.id })}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="section">Расходы</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th>Категория</th>
              <th>Сумма</th>
              <th>Комментарий</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(expenses.data?.items || []).map((item) => (
              <tr key={item.id}>
                <td>{item.date}</td>
                <td>{item.category}</td>
                <td>{price(item.amount)}</td>
                <td>{item.comment}</td>
                <td>
                  <button
                    type="button"
                    className="link small danger"
                    onClick={() => remove.mutate({ collection: 'expenses', id: item.id })}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Данные за {date(today)}</p>
    </div>
  )
}
