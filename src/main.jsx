import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './screens.css'
import Root from './Root.jsx'
import { SettingsProvider } from './SettingsProvider.jsx'
import { AuthProvider } from './AuthProvider.jsx'
import { RolesProvider } from './RolesProvider.jsx'
import { unsubscribePush } from './push.js'
import { PushSync } from './PushSync.jsx'
import { ErrorBoundary } from './Status.jsx'
import { reloadOnUpdate } from './stale-chunk.js'

reloadOnUpdate()
// шрифт — отдельно от стилей: медленный сервер шрифтов не держит первый экран
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&display=swap' }))
// работа без сети: не вышло (робот магазина, обрыв сети) — сайт живёт и без воркера
if (import.meta.env.PROD) window.addEventListener('load', () => navigator.serviceWorker?.register('/sw.js').catch(() => {}))

// фото не загрузилось (нет сети) — вместо значка битой картинки песочная плашка (.img-broken в index.css)
window.addEventListener('error', (e) => {
  if (e.target instanceof HTMLImageElement) e.target.classList.add('img-broken')
}, true)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SettingsProvider>
      {/* падение во входе/ролях/push — экран «повторить», а не белый экран */}
      <ErrorBoundary full>
        <AuthProvider beforeSignOut={unsubscribePush}>
          <RolesProvider>
            <PushSync />
            <Root />
          </RolesProvider>
        </AuthProvider>
      </ErrorBoundary>
    </SettingsProvider>
  </StrictMode>,
)


// отчёты о падениях — только если задан ключ; без личных данных (почта/ip не уходят)
// только с выложенного сайта: ошибки разработки (localhost) почту не засоряют
if (import.meta.env.PROD && import.meta.env.VITE_SENTRY_DSN) {
  import('@sentry/react').then((Sentry) =>
    Sentry.init({ dsn: import.meta.env.VITE_SENTRY_DSN, sendDefaultPii: false, release: import.meta.env.VITE_VERCEL_GIT_COMMIT_SHA }),
  )
}
