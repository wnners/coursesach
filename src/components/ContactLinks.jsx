import { PHONE, PHONE_DISPLAY, TELEGRAM_URL, WHATSAPP_URL } from '../lib/contact'

export default function ContactLinks({ title = 'Связаться со мной' }) {
  return (
    <div className="contact-block">
      <span className="muted small">{title}</span>
      <div className="contact-links">
        <a className="btn btn-accent" href={WHATSAPP_URL} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
        <a className="btn btn-ghost" href={TELEGRAM_URL} target="_blank" rel="noreferrer">
          Telegram
        </a>
        <a className="btn btn-ghost" href={`tel:${PHONE}`}>
          {PHONE_DISPLAY}
        </a>
      </div>
    </div>
  )
}
