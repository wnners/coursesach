export function price(value, currency = 'KZT') {
  return `${new Intl.NumberFormat('ru-RU').format(Number(value) || 0)} ${currency}`
}

export function date(value) {
  if (!value) return '—'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('ru-RU')
}

export function title(product) {
  return [product.brand, product.model, product.storage && `${product.storage} ГБ`].filter(Boolean).join(' ')
}
