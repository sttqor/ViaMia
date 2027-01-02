import { lazy, Suspense, useEffect } from "react";
import { MotionConfig } from "motion/react";
import App from "./App.jsx";
import { ContentProvider } from "./ContentProvider.jsx";
import { ErrorBoundary, Loader } from "./Status.jsx";
import { PrivacyScreen } from "./Privacy.jsx";

// /agency — кабинет турагентства, /admin — модерация (playbooks/agency-cabinet).
// Грузятся отдельно, туристу этот код не нужен. На vercel все пути отдают index.html (vercel.json).
const AgencyApp = lazy(() => import("./agency/AgencyApp.jsx"));
const AdminApp = lazy(() => import("./agency/AdminApp.jsx"));

export default function Root() {
  // заглушка из index.html (цвет заставки) — убрать, когда первый экран уже на месте:
  // у туриста это заставка того же цвета, поэтому шва не видно
  useEffect(() => {
    document.getElementById("boot-splash")?.remove();
  }, []);
  const path = window.location.pathname.replace(/\/+$/, "");
  const Screen = path === "/agency" ? AgencyApp : path === "/admin" ? AdminApp : null;
  // открытые ссылки на документы (магазины, платёжка, анкета агентства)
  if (["/privacy", "/terms", "/payment", "/agency-terms"].includes(path)) {
    return (
      <MotionConfig reducedMotion="user">
        <PrivacyScreen kind={path.slice(1)} onBack={() => window.location.assign("/")} />
      </MotionConfig>
    );
  }
  return (
    // «уменьшить движение» в ОС: остаётся только прозрачность
    <MotionConfig reducedMotion="user">
      <ErrorBoundary full>
      {/* города и туры нужны и кабинету с модерацией: без них там падали «Туры», «Прогулки», «Журнал» и редактор */}
      <ContentProvider>
        {Screen ? (
          <Suspense fallback={<Loader full />}>
            <Screen />
          </Suspense>
        ) : (
          <App />
        )}
      </ContentProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
