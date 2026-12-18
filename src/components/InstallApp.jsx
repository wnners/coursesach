import { useInstallPrompt } from '../hooks/useInstallPrompt'

export default function InstallApp() {
  const { canInstall, installed, install } = useInstallPrompt()
  const isIOS =
    /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone

  if (installed) return null
  if (canInstall) {
    return (
      <div className="install-card">
        <div>
          <strong>Установить приложение</strong>
          <span className="muted small">Ярлык на экран, без адресной строки</span>
        </div>
        <button type="button" className="btn btn-primary" onClick={install}>
          Установить
        </button>
      </div>
    )
  }
  if (isIOS) {
    return (
      <div className="install-card">
        <div>
          <strong>Установить на iPhone</strong>
          <span className="muted small">Поделиться → На экран «Домой»</span>
        </div>
      </div>
    )
  }
  return null
}
