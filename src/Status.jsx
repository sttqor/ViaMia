// Загрузка, ошибки и «нет интернета» — одинаково по всему приложению.
// Символика: түндүк (крутится при загрузке) и полоска узора «кочкор мүйүз».
import { Component, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RotateCw, WifiOff } from "lucide-react";
import { useSettings } from "./settings-context";
import { claimReload, isBrokenDeploy, isStaleChunk, reloadFresh } from "./stale-chunk";
import "./Status.css";

export function Loader({ full = false, label }) {
  const { t } = useSettings();
  return (
    <div className={`status-loader ${full ? "is-full" : ""}`} role="status" aria-live="polite">
      <span className="tunduk-spin" aria-hidden="true" />
      <span className="status-loader-text">{label || t("status.loading")}</span>
    </div>
  );
}

export function ErrorView({ title, text, onRetry, full = false }) {
  const { t } = useSettings();
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  return (
    <div className={`status-error ${full ? "is-full" : ""}`} role="alert">
      <span className="tunduk-mark" aria-hidden="true" />
      <b>{title || t(offline ? "status.offlineTitle" : "status.errorTitle")}</b>
      <span className="muted">{text || t(offline ? "status.offlineText" : "status.errorText")}</span>
      <span className="orn-band" aria-hidden="true" />
      {onRetry && (
        <button type="button" className="cta status-retry" onClick={onRetry}>
          <RotateCw size={16} /> {t("status.retry")}
        </button>
      )}
    </div>
  );
}

// Любая неожиданная ошибка в экране → понятный экран с «повторить», а не белая пустота.
// Тексты берём из ErrorView (там useSettings), сам класс хуки не может.
export class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error(error);
    // вышла новая версия — обновляемся сами. Не у мини-карты: там рядом может быть недописанное сообщение
    if ((this.props.full || this.props.autoReload) && isStaleChunk(error) && claimReload()) {
      this.setState({ reloading: true });
      reloadFresh(this.props.autoReload);
      return;
    }
    // React 19 не пускает пойманные ошибки дальше — без этого Sentry их не видит
    if (import.meta.env?.VITE_SENTRY_DSN) this.report(error, { contexts: { react: { componentStack: info?.componentStack } } });
  }
  async report(error, context) {
    const lost = isStaleChunk(error);
    if (lost && !(await isBrokenDeploy())) return;
    // своя группа в Sentry: старые копии сайта шлют ту же ошибку, их группы в архиве
    import("@sentry/react")
      .then((Sentry) => Sentry.captureException(error, lost ? { ...context, fingerprint: ["broken-deploy"] } : context))
      .catch(() => {});
  }
  render() {
    if (!this.state.error) return this.props.children;
    if (this.state.reloading) return <Loader full={this.props.full} />;
    const retry = () => {
      // не догрузился кусок кода (обычно нет сети или вышла новая версия) — перезагружаем целиком
      if (isStaleChunk(this.state.error)) {
        reloadFresh(this.props.autoReload);
        return;
      }
      this.setState({ error: null });
      this.props.onReset?.();
    };
    return <ErrorView full={this.props.full} onRetry={retry} />;
  }
}

// Тонкая плашка сверху, пока нет интернета. Через 4 секунды остаётся значок: слова закрывали бы кнопки шапки
export function OfflineBanner() {
  const { t } = useSettings();
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  const [short, setShort] = useState(false);
  useEffect(() => {
    if (online) return undefined;
    const id = setTimeout(() => setShort(true), 4000);
    return () => {
      clearTimeout(id);
      setShort(false);
    };
  }, [online]);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  return (
    <AnimatePresence>
      {!online && (
        <motion.div
          className={`offline-banner ${short ? "is-short" : ""}`}
          role="status"
          aria-label={t("status.offlineBanner")}
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
        >
          <WifiOff size={14} /> {!short && t("status.offlineBanner")}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
