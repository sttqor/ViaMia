import { Fragment, useEffect, useState } from "react";
import { BadgeCheck, Ban, Building2, FileText, LogOut, Search, X } from "lucide-react";
import { safeHttp } from "../components/shared";
import { useAuth } from "../auth-context";
import { useSettings } from "../settings-context";
import { useContent } from "../content-context";
import { pathText } from "../cities";
import { LoginScreen } from "../Login";
import { Segmented } from "../Segmented";
import { durationMinutes } from "../i18n";
import { prettyPhone } from "../phone";
import { fetchAgencies, fetchIsAdmin, fetchToursForReview, openDoc, reviewAgency, reviewTour, setPause } from "./agency-api";
import { LogTab } from "./LogTab";
import { BookingsTab } from "./BookingsTab";
import { PaymentsTab } from "./PaymentsTab";
import { ReportsTab } from "./ReportsTab";
import { AgencyHeader, StatusBadge } from "./ui";
import "./agency.css";

// Модерация платформы: /admin. Доступ — только тем, кто в таблице public.admins
// (playbooks/agency-cabinet/toolbox/03-make-admin.sql). Права проверяет база, не этот экран.
// Что смотреть — playbooks/agency-cabinet/toolbox/accreditation-checklist.md и tour-checklist.md.

const NO_AGENCY = { id: null }; // заявки на туры, у агентства которых нет кабинета

export default function AdminApp({ onExit, onOpenAgency }) {
  // null — кабинет открыт как рабочий экран аккаунта: «назад» в туристическое приложение нет
  const exit = onExit === null ? undefined : onExit || (() => window.location.assign("/"));
  const { t } = useSettings();
  const { enabled, user, signOut } = useAuth();
  // ответ привязан к аккаунту: сменили аккаунт — снова «проверяем», без мигания «нет доступа»
  const [check, setCheck] = useState({ for: null, admin: false });
  const admin = user && check.for === user.id ? check.admin : null; // null — проверяем
  const [tab, setTab] = useState("agencies");

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!user) return;
    let off = false;
    let retry = null;
    fetchIsAdmin()
      .then((v) => !off && setCheck({ for: user.id, admin: v }))
      // сбой сети — это не сразу «нет доступа»: ещё 3 попытки, потом «нет доступа» (как раньше)
      .catch(() => {
        if (off) return;
        if (attempt < 3) retry = setTimeout(() => setAttempt((n) => n + 1), 4000);
        else setCheck({ for: user.id, admin: false });
      });
    return () => {
      off = true;
      clearTimeout(retry);
    };
  }, [user, attempt]);

  if (!enabled) {
    return (
      <div className="ag-app">
        <AgencyHeader title={t("adm.title")} onBack={exit} />
        <div className="ag-body"><div className="ag-banner">{t("ag.noBackend")}</div></div>
      </div>
    );
  }
  if (!user) return <LoginScreen onBack={exit} />;

  const logout = (
    <>
      {onOpenAgency && (
        <button className="icon-btn" onClick={onOpenAgency} aria-label={t("ag.brand")}><Building2 size={18} /></button>
      )}
      <button className="icon-btn" onClick={signOut} aria-label={t("login.out")}><LogOut size={18} /></button>
    </>
  );
  const who = user.email || prettyPhone(user.phone);
  const head = <AgencyHeader title={t("adm.title")} sub={who} right={logout} onBack={exit} />;

  if (admin === null) return <div className="ag-app">{head}<div className="ag-empty">{t("ag.loading")}</div></div>;
  if (!admin) {
    return (
      <div className="ag-app">
        {head}
        <div className="ag-body">
          <div className="ag-banner is-bad">
            <b>{t("adm.denied")}</b>
            <span>{t("adm.deniedAs", { who })}</span>
            <span>{t("adm.deniedHint")}</span>
          </div>
          <button className="cta" onClick={signOut}>{t("adm.switchAccount")}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="ag-app">
      {head}
      <div className="ag-tabs">
        <Segmented
          label={t("adm.title")}
          value={tab}
          onChange={setTab}
          options={[
            { value: "agencies", label: t("adm.tab.agencies") },
            { value: "tours", label: t("adm.tab.tours") },
            { value: "leads", label: t("ag.tab.bookings") },
            { value: "payments", label: t("adm.tab.payments") },
            { value: "reports", label: t("adm.tab.reports") },
            { value: "log", label: t("adm.tab.log") },
          ]}
        />
      </div>
      <div className="ag-body">
        {tab === "agencies" && <AgenciesReview />}
        {tab === "tours" && <ToursReview />}
        {tab === "leads" && <BookingsTab agency={NO_AGENCY} />}
        {tab === "payments" && <PaymentsTab />}
        {tab === "reports" && <ReportsTab />}
        {tab === "log" && <LogTab />}
      </div>
    </div>
  );
}

// причина отказа обязательна: агентство увидит её в кабинете
function askReason(t) {
  const r = window.prompt(t("adm.reasonPrompt"));
  return r && r.trim() ? r.trim() : null;
}

async function pause(t, kind, row, done) {
  try {
    await setPause(kind, row.id, !row.paused_at);
    done();
  } catch (err) {
    console.warn(err);
    window.alert(t("ag.saveError"));
  }
}

function useList(fetcher) {
  const [list, setList] = useState(null);
  const [error, setError] = useState(false);
  const [key, setKey] = useState(0);
  useEffect(() => {
    let off = false;
    fetcher()
      .then((d) => {
        if (off) return;
        setError(false);
        setList(d);
      })
      .catch((err) => {
        console.warn(err);
        if (!off) setError(true);
      });
    return () => {
      off = true;
    };
  }, [fetcher, key]);
  return { list, error, load: () => setKey((k) => k + 1) };
}

function AgenciesReview() {
  const { t, fmtDate } = useSettings();
  const { list, error, load } = useList(fetchAgencies);
  const [filter, setFilter] = useState("pending");

  async function act(a, status) {
    let reason = null;
    if (status !== "approved") {
      reason = askReason(t);
      if (!reason) return;
    }
    try {
      await reviewAgency(a, status, reason);
      load();
    } catch (err) {
      console.warn(err);
      window.alert(t(err.stale ? "adm.staleAgency" : "ag.loadError"));
      if (err.stale) load();
    }
  }

  // одобренное, но сменившее название или логотип — снова ждёт проверки
  const recheck = (a) => a.status === "approved" && !a.verified;
  const shown = (list || []).filter((a) => filter === "all" || a.status === filter || (filter === "pending" && recheck(a)));
  return (
    <>
      <Segmented
        label={t("adm.tab.agencies")}
        value={filter}
        onChange={setFilter}
        options={["pending", "approved", "rejected", "all"].map((v) => ({ value: v, label: t(`adm.f.${v}`) }))}
      />
      {error && <div className="form-error">{t("ag.loadError")}</div>}
      {list === null && !error && <div className="ag-empty">{t("ag.loading")}</div>}
      {list && shown.length === 0 && <div className="card ag-empty">{t("adm.empty")}</div>}
      {shown.map((a) => (
        <article key={a.id} className="card ag-panel">
          <div className="row between gap-6">
            <h2>{a.name}</h2>
            <StatusBadge kind="agency" status={a.status} />
          </div>
          <dl className="ag-kv">
            {[
              ["ag.f.legal", a.legal_name],
              ["ag.f.inn", a.inn],
              ["ag.f.license", a.license_no],
              ["ag.f.address", a.address],
              ["ag.f.phone", a.phone],
              ["ag.f.telegram", a.telegram],
              ["ag.f.email", a.email],
              ["ag.f.website", a.website],
              ["ag.f.founded", a.founded_year],
              ["ag.f.tourists", a.tourists_per_year],
              ["adm.created", fmtDate(a.created_at.slice(0, 10))],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <Fragment key={k}>
                  <dt>{t(k)}</dt>
                  <dd>{v}</dd>
                </Fragment>
              ))}
          </dl>
          {a.about && <p className="t-sm muted">{a.about}</p>}
          <span className="ag-hint">{t("adm.innCheck")}</span>
          {/* у ГНС нет открытого API: открываем поиск по ИНН и копируем номер — вставить в кабинет salyk.kg */}
          {a.inn && (
            <a
              className="pill ag-file-btn"
              href={`https://www.google.com/search?q=${encodeURIComponent(`ИНН ${a.inn}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => navigator.clipboard?.writeText(a.inn).catch(() => {})}
            >
              <Search size={14} /> {t("adm.innSearch")}
            </a>
          )}
          <div className="stack-8">
            {a.doc_paths.length === 0 && <span className="ag-reason">{t("adm.noDocs")}</span>}
            {a.doc_paths.map((p, i) => (
              <button key={p} className="ag-file-row" onClick={() => openDoc(p)}>
                <FileText size={16} /> <span className="grow">{t("ag.f.docN", { n: i + 1 })}</span>
              </button>
            ))}
          </div>
          {a.reject_reason && <span className="ag-reason">{t("ag.reason")}: {a.reject_reason}</span>}
          {recheck(a) && <span className="ag-reason">{t("adm.recheck")}</span>}
          {a.paused_at && <span className="ag-reason">{t("adm.log.paused")}</span>}
          <div className="row wrap gap-6">
            {(a.status !== "approved" || recheck(a)) && (
              <button className="pill on" onClick={() => act(a, "approved")}><BadgeCheck size={14} /> {t("adm.approve")}</button>
            )}
            {a.status !== "rejected" && (
              <button className="pill" onClick={() => act(a, "rejected")}><X size={14} /> {t("adm.reject")}</button>
            )}
            {a.status !== "blocked" && (
              <button className="pill" onClick={() => act(a, "blocked")}><Ban size={14} /> {t("adm.block")}</button>
            )}
            {(a.paused_at || a.status === "approved") && (
              <button className="pill" onClick={() => pause(t, "agency", a, load)}>{t(a.paused_at ? "adm.resume" : "adm.pauseAgency")}</button>
            )}
          </div>
        </article>
      ))}
    </>
  );
}

function ToursReview() {
  const { t, money, fmtDuration } = useSettings();
  const { cityName } = useContent();
  const { list, error, load } = useList(fetchToursForReview);
  const [filter, setFilter] = useState("review");

  async function act(row, status) {
    let reason = null;
    if (status !== "published") {
      reason = askReason(t);
      if (!reason) return;
    }
    try {
      await reviewTour(row, status, reason);
      load();
    } catch (err) {
      console.warn(err);
      window.alert(t(err.stale ? "adm.stale" : "ag.loadError"));
      if (err.stale) load();
    }
  }

  const shown = (list || []).filter((r) => filter === "all" || r.status === filter);
  return (
    <>
      <Segmented
        label={t("adm.tab.tours")}
        value={filter}
        onChange={setFilter}
        options={["review", "published", "all"].map((v) => ({ value: v, label: t(`adm.t.${v}`) }))}
      />
      {error && <div className="form-error">{t("ag.loadError")}</div>}
      {list === null && !error && <div className="ag-empty">{t("ag.loading")}</div>}
      {list && shown.length === 0 && <div className="card ag-empty">{t("adm.empty")}</div>}
      {shown.map((r) => (
        <article key={r.id} className="card ag-panel">
          <div className="row between gap-6">
            <h2>{r.title}</h2>
            <StatusBadge kind="tour" status={r.status} />
          </div>
          <div className="row wrap gap-6 t-sm">
            <b>{r.agency?.name}</b>
            {r.agency && <StatusBadge kind="agency" status={r.agency.status} />}
          </div>
          {r.agency && r.agency.status !== "approved" && <span className="ag-reason">{t("adm.agencyNotApproved")}</span>}
          <div className="ag-photos">
            {r.images.map((u, i) => (
              <a key={u} className="ag-photo" href={safeHttp(u)} target="_blank" rel="noopener noreferrer"><img src={u} alt={`${r.title}, ${i + 1}`} /></a>
            ))}
          </div>
          <div className="muted t-sm">
            {r.type} · {r.place} · {fmtDuration(durationMinutes(r.duration))} ·{" "}
            {r.price == null ? t("price.request") : money(Number(r.price))}
            {r.langs ? ` · ${r.langs}` : ""}
            {r.group_size ? ` · ${r.group_size}` : ""}
          </div>
          <div className="t-sm"><b>{t("ag.t.path")}:</b> {pathText(r, cityName, t)}</div>
          {r.description && <p className="body-text t-sm">{r.description}</p>}
          {r.highlights.length > 0 && <ul className="t-sm">{r.highlights.map((h) => <li key={h}>{h}</li>)}</ul>}
          {r.itinerary?.length > 0 && (
            <div className="t-sm">
              <b>{t("ag.t.plan")}:</b>
              <ul>{r.itinerary.map((p, i) => <li key={i}>{p.time ? `${p.time} — ${p.title}` : p.title}</li>)}</ul>
            </div>
          )}
          <div className="t-sm"><b>{t("ag.t.freeCancel")}:</b> {t(r.free_cancel ? "adm.yes" : "adm.no")}</div>
          {r.includes.length > 0 && (
            <div className="detail-chips">{r.includes.map((h) => <span key={h} className="detail-chip">{h}</span>)}</div>
          )}
          <div className="t-sm">
            <b>{t("detail.meeting")}:</b> {r.meeting}{" "}
            <a
              className="route-link"
              href={`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=17/${r.lat}/${r.lng}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("adm.onMap")} ↗
            </a>
          </div>
          {safeHttp(r.source_url) && (
            <a className="route-link t-sm" href={safeHttp(r.source_url)} target="_blank" rel="noopener noreferrer">{r.source_url}</a>
          )}
          {r.reject_reason && <span className="ag-reason">{t("ag.reason")}: {r.reject_reason}</span>}
          {r.paused_at && <span className="ag-reason">{t("adm.log.paused")}</span>}
          <div className="row wrap gap-6">
            {r.status !== "published" && r.price > 0 && (
              <button className="pill on" onClick={() => act(r, "published")}><BadgeCheck size={14} /> {t("adm.publish")}</button>
            )}
            {r.status !== "rejected" && (
              <button className="pill" onClick={() => act(r, "rejected")}>
                <X size={14} /> {r.status === "published" ? t("adm.unpublish") : t("adm.reject")}
              </button>
            )}
            {(r.paused_at || r.status === "published") && (
              <button className="pill" onClick={() => pause(t, "tour", r, load)}>{t(r.paused_at ? "adm.resume" : "adm.pause")}</button>
            )}
          </div>
        </article>
      ))}
    </>
  );
}
