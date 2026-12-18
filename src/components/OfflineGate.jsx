import { useEffect, useState } from 'react'

export default function OfflineGate({ children }) {
  const [online, setOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  return (
    <>
      {children}
      {!online && (
        <div className="offline-screen">
          <div className="offline-card">
            <div className="offline-icon">i</div>
            <h1>Нет подключения</h1>
            <p className="muted">
              Проверьте интернет. Ранее открытые страницы приложения остаются доступны, а
              данные загрузятся после восстановления сети.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Повторить
            </button>
          </div>
        </div>
      )}
    </>
  )
}
