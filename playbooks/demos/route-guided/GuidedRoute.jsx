// Макет вкладки «Маршрут» в режиме «с гидом» — из тех же классов, что «Маршрут» и билет («поездка»).
// Тексты пока прямо здесь (это макет); в приложении — через t(). Карты нет: дорогу знает гид.
import { useState } from "react";
import { Check, Clock, MessageCircle, Navigation, Phone, UserRound } from "lucide-react";

const PLAN = [
  ["08:30", "Встреча с гидом у главного входа"],
  ["09:00", "Подъём на Сулайман-Тоо"],
  ["10:30", "Музей-пещера"],
  ["13:00", "Обед в чайхане"],
  ["15:00", "Базар Жайма, конец тура"],
];
const NOW = 2; // в день тура: какой пункт идёт сейчас

const OTHER = [
  { title: "Арсланбоб на два дня", meta: "10–11 декабря · 2 человека", status: "Ждём ответа агентства", cls: "" },
  { title: "Узген и минарет", meta: "8 декабря", status: "Отклонено: на эту дату группа собрана", cls: "is-declined" },
  { title: "Озеро Сары-Челек", meta: "Ещё не забронировано", status: null, book: true },
];

export function GuidedRoute() {
  const [today, setToday] = useState(false);
  return (
    <>
      <div className="demo-switch">
        <button type="button" className={`pill ${today ? "" : "on"}`} onClick={() => setToday(false)}>За 2 дня</button>
        <button type="button" className={`pill ${today ? "on" : ""}`} onClick={() => setToday(true)}>В день тура</button>
      </div>

      <div className="page-head">
        <div className="kicker">С гидом</div>
        <h1 className="page-title">Поездки</h1>
      </div>

      {/* .trip — та же обёртка, что у «поездки» в билете: тот же шаг между строками и карточками */}
      <div className="section-pad trip">
        {/* ближайшая поездка — как шапка билета */}
        <section className="card panel">
          {today ? (
            <div className="row gap-6 ticket-status">
              <Clock size={16} /> Идёт сейчас
            </div>
          ) : (
            <div className="row gap-6 ticket-status is-ok">
              <Check size={16} /> Подтверждено · через 2 дня
            </div>
          )}
          <div className="ticket-title">Сулайман-Тоо и старый город</div>
          <div className="t-sm">
            <b>сб, 6 декабря · 08:30</b>
          </div>
          <div className="muted t-sm">У главного входа на Сулайман-Тоо</div>

          <div className="bk-guide mt-8">
            <span className="bk-guide-photo">
              <UserRound size={24} />
            </span>
            <span className="grow">
              <span className="t-md b">Айбек</span>
              <span className="muted t-sm">гид · русский, английский</span>
            </span>
          </div>

          {today ? (
            <button className="cta mt-8">
              <Phone size={18} /> Позвонить гиду
            </button>
          ) : (
            <button className="cta mt-8">
              <Navigation size={18} /> Как добраться до встречи
            </button>
          )}
          <button className="cta ghost">
            <MessageCircle size={18} /> Чат с агентством
          </button>
        </section>

        {/* программа — тот же список, что в «поездке» билета */}
        <section className="card panel">
          <b className="mb-8">Программа</b>
          <ol className="bk-plan">
            {PLAN.map(([time, title], i) => (
              <li key={time} className={today ? (i < NOW ? "is-past" : i === NOW ? "is-now" : "") : ""}>
                <span className="bk-plan-time">{time}</span>
                <span className="bk-plan-dot" aria-hidden="true" />
                <span className="bk-plan-title">{title}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* остальные — строками как места в маршруте */}
      <div className="section-pad-bottom">
        <div className="row between mb-12">
          <b className="t-lg">Ещё поездки</b>
          <button className="text-btn">Найти тур</button>
        </div>
        {OTHER.map((o) => (
          <div key={o.title} className="card route-place-card">
            <div className="route-place-row">
              <span className="route-place-thumb" aria-hidden="true" />
              <div className="route-place-info">
                <div className="route-place-title">{o.title}</div>
                <div className="route-place-meta">{o.meta}</div>
                {o.status && <span className={`trip-status ${o.cls}`}>{o.status}</span>}
                {o.book && <button className="route-link">Забронировать</button>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
