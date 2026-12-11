import { useState } from 'react'
import { uploadFiles } from '../lib/api'

export default function ImagePicker({ images, onChange, folder = 'products' }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleFiles(event) {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    setBusy(true)
    setError('')
    try {
      const uploaded = await uploadFiles(files, folder)
      onChange([...images, ...uploaded])
    } catch (uploadError) {
      setError(uploadError.message)
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  function remove(path) {
    onChange(images.filter((image) => image.path !== path))
  }

  return (
    <div className="image-picker">
      <div className="image-grid">
        {images.map((image) => (
          <div key={image.path} className="image-cell">
            <img src={image.url} alt="" />
            <button type="button" className="image-remove" onClick={() => remove(image.path)}>
              ×
            </button>
          </div>
        ))}
        <label className="image-add">
          <input type="file" accept="image/*" multiple onChange={handleFiles} hidden />
          {busy ? 'Загрузка…' : '+ Фото'}
        </label>
      </div>
      {error && <p className="error small">{error}</p>}
    </div>
  )
}
