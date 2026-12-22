import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ChevronLeft } from "lucide-react";
import { RATE_YURT } from "./ornaments";
import { useSettings } from "./settings-context";
import { useAuth } from "./auth-context";
import { useContent } from "./content-context";
import { avgRating, canReview, deleteReview, fetchMyReviews, fetchReviews, saveReview } from "./reviews-api";
import { SCREEN_IN, TAP } from "./components/shared";

// одна «звезда» — маленькая юрта: золотая с терракотовой дверью и поясом, пустая — контур
export function Yurt({ on, size }) {
  const main = on ? "var(--gold)" : "var(--muted-2)";
  const accent = on ? "var(--terracotta)" : main;
  return (
    <svg width={size} height={size} viewBox={RATE_YURT.viewBox} aria-hidden="true">
      <path d={RATE_YURT.body} fill={on ? main : "none"} stroke={main} strokeWidth="5" strokeLinejoin="round" />
      <path d={RATE_YURT.band} fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
      <path d={RATE_YURT.door} fill={on ? accent : "none"} stroke={accent} strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

export function Stars({ value, onPick, size = 16 }) {
  const { t } = useSettings();
  return (
    <span className="rev-stars" role={onPick ? "radiogroup" : undefined} aria-label={onPick ? t("rev.rate") : `${value}/5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Yurt on={n <= value} size={size} />;
        return onPick ? (
          <button key={n} type="button" role="radio" aria-checked={n === value} aria-label={`${n}/5`} onClick={() => onPick(n)}>{icon}</button>
        ) : (
          <span key={n}>{icon}</span>
        );
      })}
    </span>
  );
}

export function ReviewItem({ r, title, onOpen }) {
  const { t, fmtDate } = useSettings();
  const Tag = onOpen ? "button" : "div";
  return (
    <Tag className="rev-item" onClick={onOpen}>
      <div className="row gap-8">
        <b className="grow">{title || r.author_name || t("rev.anon")}</b>
        <Stars value={r.rating} size={15} />
      </div>
      <p className="rev-body">{r.body}</p>
      <span className="muted t-xs">{fmtDate(String(r.created_at).slice(0, 10))}</span>
    </Tag>
  );
}

// отзывы о туре: видны всем, свой — один на тур, можно править и удалить
export function TourReviews({ tourId, onLogin }) {
  const { t } = useSettings();
  const { user } = useAuth();
  const [state, setState] = useState({ list: [], ready: true, loading: true });
  const [form, setForm] = useState(null); // { rating, body } — открыта форма
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchReviews(tourId).then((s) => alive && setState({ ...s, loading: false }));
    return () => {
      alive = false;
    };
  }, [tourId]);

  const uid = user?.id;
  const [can, setCan] = useState(false); // был ли на этом туре
  useEffect(() => {
    let alive = true;
    canReview(tourId, uid).then((v) => alive && setCan(v), () => {});
    return () => {
      alive = false;
    };
  }, [tourId, uid]);

  const mine = user ? state.list.find((r) => r.user_id === user.id) : null;
  const others = state.list.filter((r) => r !== mine);
  const avg = avgRating(state.list);

  const send = async () => {
    setBusy(true);
    setErr(false);
    try {
      const saved = await saveReview({ tourId, rating: form.rating, body: form.body });
      setState((s) => ({ ...s, list: [saved, ...s.list.filter((r) => r.id !== saved.id)] }));
      setForm(null);
    } catch {
      setErr(true);
    }
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    setErr(false);
    try {
      await deleteReview(mine.id);
      setState((s) => ({ ...s, list: s.list.filter((r) => r.id !== mine.id) }));
    } catch {
      setErr(true);
    }
    setBusy(false);
  };

  if (state.loading) return <div className="rev-item muted t-sm">…</div>;

  return (
    <div className="rev-list">
      {avg != null && (
        <div className="row gap-8 rev-avg">
          <b className="t-md">{avg.toFixed(1)}</b>
          <Stars value={Math.round(avg)} />
        </div>
      )}
      {form ? (
        <div className="rev-form">
          <Stars value={form.rating} onPick={(rating) => setForm((f) => ({ ...f, rating }))} size={32} />
          <textarea
            className="rev-input"
            rows={4}
            maxLength={1000}
            placeholder={t("rev.placeholder")}
            value={form.body}
            onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
          />
          {err && <div className="t-sm rev-err">{t("rev.err")}</div>}
          <div className="row gap-8">
            <button className="cta ghost grow" onClick={() => (setForm(null), setErr(false))} disabled={busy}>{t("common.cancel")}</button>
            <motion.button className="cta grow" whileTap={TAP} disabled={busy || !form.rating || form.body.trim().length < 3} onClick={send}>
              {t("rev.send")}
            </motion.button>
          </div>
        </div>
      ) : mine ? (
        <div className="rev-mine">
          <span className="muted t-xs">{t("rev.yours")}</span>
          <ReviewItem r={mine} />
          {err && <div className="t-sm rev-err" role="alert">{t("profile.deleteErr.other")}</div>}
          <div className="row gap-8">
            <button className="pill pill-sm" onClick={() => (setErr(false), setForm({ rating: mine.rating, body: mine.body }))}>{t("rev.edit")}</button>
            <button className="pill pill-sm" onClick={remove} disabled={busy}>{t("rev.delete")}</button>
          </div>
        </div>
      ) : user && !can ? (
        <div className="muted t-sm">{t("rev.afterTrip")}</div>
      ) : (
        <motion.button className="cta ghost" whileTap={TAP} onClick={() => (user ? setForm({ rating: 0, body: "" }) : onLogin?.())}>
          {t(user ? "rev.write" : "rev.login")}
        </motion.button>
      )}
      {others.length === 0 && !mine && <div className="muted t-sm">{t(state.error ? "profile.deleteErr.other" : "detail.noReviews")}</div>}
      {others.map((r) => <ReviewItem key={r.id} r={r} />)}
    </div>
  );
}

// «Мои отзывы» из профиля: тап — открыть тур
export function MyReviewsScreen({ onBack, onOpenTour }) {
  const { t, loc } = useSettings();
  const { user } = useAuth();
  const { byId } = useContent();
  const [state, setState] = useState({ list: [], ready: true, loading: true });
  useEffect(() => {
    let alive = true;
    fetchMyReviews(user?.id).then((s) => alive && setState({ ...s, loading: false }));
    return () => {
      alive = false;
    };
  }, [user?.id]);
  return (
    <motion.div className="gyg-scroll screen" {...SCREEN_IN}>
      <div className="screen-head">
        <button className="icon-btn" onClick={onBack} aria-label={t("common.back")}>
          <ChevronLeft size={20} />
        </button>
        <b className="grow">{t("rev.mine")}</b>
      </div>
      <div className="screen-body rev-mine-list">
        {state.loading ? (
          <div className="muted t-sm">…</div>
        ) : !state.ready || state.list.length === 0 ? (
          <div className="muted t-sm">{t(state.error ? "profile.deleteErr.other" : "rev.mineEmpty")}</div>
        ) : (
          state.list.map((r) => {
            const tour = byId(r.tour_id);
            return <ReviewItem key={r.id} r={r} title={tour ? loc(tour).title : r.tour_id} onOpen={tour ? () => onOpenTour(tour) : undefined} />;
          })
        )}
      </div>
    </motion.div>
  );
}
