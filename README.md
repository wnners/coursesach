# iStore Trade

https://coursesach.onrender.com/

Интернет-магазин смартфонов с Trade-In, учётом финансов, парсером объявлений и Telegram-ботом.

Стек: React 19 + Vite (PWA), Flask, Firebase Firestore (без биллинга), хранилище фото (локально / Cloudinary / Firestore), Celery + Redis (опционально), Playwright.

## Как устроено

- **Firestore** — единая база: товары, брони, Trade-In, покупки, продажи, расходы, объявления, настройки. Проект `istore-trade-2251fd`, тариф Spark (бесплатный).
- **Фото** — из админки конвертируются в WebP. В локальной разработке пишутся в `backend/uploads/`; на Render без Cloudinary сохраняются в Firestore (`media`) и раздаются по `/api/media/<id>`; при заданных ключах Cloudinary — загружаются в Cloudinary (`STORAGE_BACKEND` / автовыбор).
- **Пользователи и админ** — обычные пользователи регистрируются по email или входят через Google, админ входит логином `adil` / `1234567` из `backend/.env`. Сессия на cookie. Firebase Authentication не используется (на Spark он требует биллинга).
- **Лайки** — авторизованный пользователь ставит ♥ на устройство, список хранится в `favorites` и показывается в разделе «Избранное».
- **Личный кабинет** — `/account`: профиль (имя, телефон, смена пароля), мои брони с отменой, мои заявки Trade-In с кодом и вилкой оценки, избранное.
- **Связь** — кнопки WhatsApp, Telegram и звонка на `+7 771 977 1102` на карточке товара, в Trade-In, на главной и в футере.
- **Уведомления** — заявка Trade-In получает номер-код и отправляется на email (если настроен SMTP) и в Telegram админа.
- **Celery + Redis** — парсер OLX и рассылки. Без Redis парсер запускается прямо в запросе, остальное работает.

## Запуск

Backend:

```
cd backend
pip install -r requirements.txt
python -m flask --app wsgi run --port 5000
```

Frontend:

```
npm install
npm run dev
```

Откройте http://localhost:5173. Обычный пользователь регистрируется на странице «Вход» → «Регистрация», админ входит как `adil` / `1234567`.

## Настройка

`backend/.env`:

```
FIREBASE_PROJECT_ID=istore-trade-2251fd
FIREBASE_CREDENTIALS_PATH=serviceAccountKey.json
LOCAL_ADMIN_USER=adil
LOCAL_ADMIN_PASSWORD=1234567
UPLOAD_DIR=uploads
```

`serviceAccountKey.json` — ключ сервисного аккаунта Firebase (Project settings → Service accounts → Generate new private key), положить в `backend/`.

### Google-вход (бесплатно)

1. Google Cloud Console → APIs & Services → OAuth consent screen (External).
2. Credentials → Create credentials → OAuth client ID → Web application.
3. Authorized redirect URI: `http://localhost:5173/api/auth/google/callback`.
4. В `backend/.env` заполните `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`.
5. Перезапустите backend — кнопка «Продолжить с Google» появится на странице входа.

### Email-уведомления

`backend/.env`:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=ваш@gmail.com
SMTP_PASSWORD=пароль-приложения-google
SMTP_FROM=ваш@gmail.com
SMTP_USE_TLS=true
NOTIFY_EMAIL=adilkairzanov5@gmail.com
```

Для Gmail включите двухфакторную аутентификацию и создайте «Пароль приложения». Без SMTP заявки всё равно сохраняются, а уведомление пишется в лог.

## Trade-In

Модель цены: базовая цена модели по памяти × коэффициенты (состояние, аккумулятор, экран, корпус, вода, неисправности). Итог округляется вниз до 1000 ₸, клиенту показывается вилка «от … до …» (-5%) с оговоркой про комплект и регион версии. Проценты по коэффициентам клиенту не показываются.

Текущие коэффициенты состояния: `ideal` 1.0, `good` 0.95, `fair` 0.89.

Прайс лежит в `backend/data/valuation.json`. Изменить и заново применить:

```
cd backend
python -m flask --app wsgi import-valuation
```

Или в админке: Настройки → Прайс оценки → «Импортировать прайс».

Файл `valuation.json`:

```json
{
  "basePrices": { "iPhone 13": { "128": 95000, "256": 108000 } },
  "multipliers": {
    "condition": { "ideal": 1.0, "good": 0.95, "fair": 0.89 },
    "screenDamage": { "none": 1.0, "light_scratches": 0.95, "deep_scratches": 0.88, "cracked": 0.6 },
    "bodyDamage": { "none": 1.0, "scuffs": 0.97, "dents": 0.9, "cracked_back": 0.78 },
    "waterDamage": 0.5,
    "hasIssues": 0.65
  },
  "batteryDeductions": [
    { "min": 93, "max": 100, "multiplier": 1.0 },
    { "min": 85, "max": 92, "multiplier": 0.95 },
    { "min": 80, "max": 84, "multiplier": 0.9 },
    { "min": 0, "max": 79, "multiplier": 0.83 }
  ],
  "minFloorPrice": 15000
}
```

## Парсер (опционально)

```
cd backend
docker compose up -d redis
celery -A app.tasks.celery_app.celery worker -l info -P solo
celery -A app.tasks.celery_app.celery beat -l info
playwright install chromium
```

Ссылки на поиск OLX задаются в админке: Настройки → Поиски парсера.

## Telegram (опционально)

Заполните `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_CHAT_ID`, `TELEGRAM_CHANNEL_ID`. Webhook:

```
https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<ДОМЕН>/api/bot/telegram/<TELEGRAM_WEBHOOK_SECRET>
```

## Деплой на Render (бесплатно)

Flask раздаёт и собранный React (`dist`), и API — один сервис, cookie-сессии работают без настройки доменов.

1. render.com → New → Blueprint → выбери репозиторий `wnners/coursesach` (файл `render.yaml` подхватится сам).
2. В Render → сервис → Environment заполни:
   - `LOCAL_ADMIN_PASSWORD` — пароль админа (`1234567` по умолчанию, можно оставить).
   - `APP_URL` и `CORS_ORIGINS` — адрес сервиса, например `https://istore-trade.onrender.com`.
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — опционально: если заданы, новые фото идут в Cloudinary. Без них на Render фото сохраняются в Firestore (`media`) и не пропадают.
3. Secret File: добавь `serviceAccountKey.json` (Firebase → Service accounts → Generate new private key). Путь уже задан: `/etc/secrets/serviceAccountKey.json`.
4. Deploy.

Ограничения бесплатного Render: сервис засыпает через 15 минут без трафика (первый заход около минуты), SMTP-порты закрыты (email-уведомления требуют Brevo/Resend), фоновые воркеры недоступны (парсер запускается вручную из админки).

## Приложение (PWA)

Сайт устанавливается как приложение на Android (Chrome) и iPhone (Safari → «На экран Домой»).

- `public/manifest.webmanifest` — имя, иконки, `display: standalone`, цвета.
- `public/icons/`: иконки 192, 512, maskable и apple-touch.
- `vite.config.js` → `vite-plugin-pwa`: при `npm run build` генерируются `dist/sw.js` и `registerSW.js`, кэшируется оболочка; `/api/*` и `/uploads/*` не кэшируются.
- `public/offline.html` и `OfflineGate` — экран «Нет подключения» с кнопкой «Повторить».
- `useInstallPrompt` + `InstallApp` — кнопка «Установить приложение» на главной.
- Темы: светлая и тёмная, переключатель в шапке и админке, выбор хранится в `localStorage`.
- Адаптив: 360 / 768 / 1920 px; при ширине ≤1024 меню превращается в бургер, на телефонах появляется нижняя навигация.

PWA-функции работают в production-сборке (`npm run build` + `npm run preview` или Flask на Render), в `npm run dev` service worker отключён.

В дальнейшем развитии: Web Push-уведомления и сборка APK через Capacitor.

## Проверки

```
npm run lint
npm run build
cd backend
python -m pytest tests -q
```
