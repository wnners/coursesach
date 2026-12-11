import { Link } from 'react-router-dom'
import { price, title } from '../lib/format'

const conditions = {
  new: 'Новый',
  excellent: 'Отличное',
  good: 'Хорошее',
  fair: 'Удовлетворительное',
  broken: 'На запчасти',
}

export default function ProductCard({ product, sold = false, liked = false, onLike }) {
  const image = product.images?.[0]?.url
  return (
    <Link to={`/product/${product.id}`} className="card product-card">
      <div className="product-media">
        {image ? (
          <img src={image} alt={title(product)} loading="lazy" />
        ) : (
          <div className="product-placeholder">Нет фото</div>
        )}
        {sold ? (
          <span className="badge badge-muted overlay">Продано</span>
        ) : (
          <span className="badge overlay">{conditions[product.condition] || product.condition}</span>
        )}
        {onLike && (
          <button
            type="button"
            className={liked ? 'like active' : 'like'}
            aria-label="В избранное"
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              onLike(product)
            }}
          >
            ♥
          </button>
        )}
      </div>
      <div className="product-body">
        <h3>{title(product)}</h3>
        <p className="muted small">
          {product.color || '—'} {product.batteryHealth ? `· АКБ ${product.batteryHealth}%` : ''}
        </p>
        <div className="product-foot">
          <strong>{price(product.price, product.currency)}</strong>
          <span className="muted small">♥ {product.likes || 0}</span>
        </div>
      </div>
    </Link>
  )
}
