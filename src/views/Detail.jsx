import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, Check, ChevronDown, ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import { useAuth } from "../auth-context";
import { LoginScreen } from "../Login.jsx";
import { TourReviews } from "../Reviews.jsx";
import { AgencyProfile } from "../AgencyProfile.jsx";
import { ReportDialog } from "../ReportDialog";
import { regionsOf } from "../cities";
import { track, trackUse } from "../track";
import { planDays, tourLength } from "../tour-plan";
import { tourUrl } from "../place-card";
import { useShareLink } from "../useShareLink";
import { TourHero } from "./TourHero.jsx";
import { useSettings } from "../settings-context";
import { flyToRoute } from "../flyToRoute";
import { SPRING, SCREEN_IN, STAGGER, RISE, TAP, isEatery } from "../components/shared";
import { SaveHeart, Ticker, TourPath } from "../components/ui.jsx";

// раскрывающаяся строка «заголовок · стрелка»
function Fold({ title, open, onToggle, children }) {
  return (
    <div className="fold">
      <button className="fold-head" onClick={onToggle} aria-expanded={open}>
        <span className="grow">{title}</span>
        <ChevronDown size={18} className={open ? "fold-chev open" : "fold-chev"} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="fold-body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}>
            <div className="fold-inner">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// программа по дням: день, его название, пункты со временем
function Schedule({ days }) {
  return (
    <ol className="tour-days">
      {days.map((d, i) => (
        <li key={i} className={d.label ? undefined : "is-plain"}>
          {d.label && <span className="tour-day">{d.label}</span>}
          {d.title && <h3>{d.title}</h3>}
          {d.items.map((p, k) => <div key={k} className="tour-step">{p.time && <time>{p.time}</time>}<span>{p.title}</span></div>)}
        </li>
      ))}
    </ol>
  );
}

// 5. ДЕТАЛЬНЫЙ ЭКРАН И БРОНИРОВАНИЕ
export function Detail({ exp: raw, saved, inRoute, onBack, onToggleSave, onToggleRoute, onBook, onOpenMap, onOpenTour }) {
  const { user, enabled: authOn } = useAuth();
  const [askLogin, setAskLogin] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [showAgency, setShowAgency] = useState(false);
  const [meetOpen, setMeetOpen] = useState(false);
  const [copied, share] = useShareLink();
  const { t, loc, lang, moneyParts, fmtDuration } = useSettings();
  const exp = loc(raw);
  const self = !!raw.selfGuided;
  const home = regionsOf(raw)[0];
  // воронка — только туры из базы, прогулки «сам» не бронируют и считаются по городу
  useEffect(() => {
    if (self) trackUse("walk_open", home, raw.id);
    else track("tour_view", raw.id);
  }, [self, home, raw.id]);
  const photos = raw.images?.length ? raw.images : [exp.image].filter(Boolean);
  const days = planDays(exp.itinerary);
  const highlights = exp.highlights || [];
  const included = [...(exp.includes || []), exp.freeCancel && t("detail.freeCancel").replace(/^✓\s*/, "")].filter(Boolean);
  const length = fmtDuration(tourLength(exp));
  // одна тихая строка под названием
  const facts = [exp.rating != null && `★ ${exp.rating.toFixed(1)}`, length, exp.lang, exp.group].filter(Boolean);
  const [price, price2] = exp.price == null ? [] : moneyParts(exp.price);
  // профиль и тур — в одном окне прокрутки: без этого профиль открывается с середины списка
  const toggleAgency = (on) => {
    setShowAgency(on);
    window.scrollTo(0, 0);
  };
  if (askLogin && authOn && !user) return <LoginScreen onBack={() => setAskLogin(false)} />;
  if (showAgency)
    return (
      <AgencyProfile
        tour={raw}
        onBack={() => toggleAgency(false)}
        onOpenTour={(x) => {
          toggleAgency(false);
          if (x.id !== raw.id) onOpenTour?.(x);
        }}
      />
    );
  return (
    <motion.div className="gyg-scroll screen detail" {...SCREEN_IN}>
      <TourHero photos={photos} title={exp.title} facts={facts.join(" · ")}>
        <button className="icon-btn detail-back" onClick={onBack} aria-label={t("common.back")}>
          <ChevronLeft size={20} />
        </button>
        <button className="save-btn detail-save" onClick={() => onToggleSave(exp.id)} aria-label={saved ? t("common.unsave") : t("common.save")}>
          <SaveHeart saved={saved} />
        </button>
        <button className="save-btn detail-share" onClick={() => (trackUse("share", home, raw.id), share(exp.title, tourUrl(raw.id, lang)))} aria-label={t(copied ? "map.poi.copied" : "map.poi.share")}>
          {copied ? <Check size={20} /> : <Share2 size={20} />}
        </button>
      </TourHero>
      <motion.div className="screen-body detail-sheet" variants={STAGGER} initial="hidden" animate="show">
        <TourPath exp={raw} />
        {included.length > 0 && (
          <motion.section variants={RISE}>
            <h2 className="detail-h">{t("detail.includes")}</h2>
            <ul className="detail-list">{included.map((x) => <li key={x}>{x}</li>)}</ul>
          </motion.section>
        )}
        {(days.length > 0 || highlights.length > 0) && (
          <motion.section variants={RISE}>
            <div className="detail-head">
              <h2 className="detail-h">{t(days.length ? "detail.schedule" : "detail.whatsOn")}</h2>
              <b>{length}</b>
            </div>
            {days.length > 0 ? <Schedule days={days} /> : <ul className="detail-list">{highlights.map((h) => <li key={h}>{h}</li>)}</ul>}
          </motion.section>
        )}
        {exp.description && (
          <motion.section variants={RISE}>
            <h2 className="detail-h">{t("detail.about")}</h2>
            <p className="detail-text">{exp.description}</p>
            {/* есть программа — «что посмотрим» не теряется, а дополняет описание */}
            {days.length > 0 && highlights.length > 0 && <ul className="detail-list mt-12">{highlights.map((h) => <li key={h}>{h}</li>)}</ul>}
          </motion.section>
        )}
        <div className="folds">
          <Fold title={t(self ? "detail.start" : "detail.meeting")} open={meetOpen} onToggle={() => setMeetOpen((o) => !o)}>
            <div>{exp.meeting}</div>
            {exp.lat != null && exp.lng != null && (
              <button className="text-link" onClick={() => onOpenMap(raw)}>{t("detail.openMap")}</button>
            )}
          </Fold>
          {!self && exp.agencyName && (
            <button className="fold organizer" onClick={() => toggleAgency(true)} aria-label={t("org.open", { name: exp.agencyName })}>
              {raw.agencyLogo ? (
                <img className="agency-logo" src={raw.agencyLogo} alt="" />
              ) : (
                <div className="agency-logo">{exp.agencyName.slice(0, 1)}</div>
              )}
              <div className="grow">
                <b className="t-md">{exp.agencyName}</b>
                {raw.agencyVerified ? (
                  <span className="organizer-ok"><BadgeCheck size={14} /> {t("label.verified")}</span>
                ) : (
                  <span className="muted t-sm">{t("detail.fromSite")}</span>
                )}
              </div>
              <ChevronRight size={18} className="fold-chev" />
            </button>
          )}
        </div>
        <h2 className="detail-h">{t("detail.reviews")}</h2>
        <TourReviews tourId={raw.id} onLogin={() => setAskLogin(true)} />
        {!self && raw.agencyId && (
          <button type="button" className="text-btn text-btn-muted" onClick={() => (user ? setReporting(true) : setAskLogin(true))}>{t("rep.tour")}</button>
        )}
        {reporting && <ReportDialog target={{ kind: "tour", id: raw.id }} onClose={() => setReporting(false)} />}
      </motion.div>
      <motion.div
        className="sticky-buy"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ ...SPRING, delay: 0.15 }}
      >
        <div>
          {isEatery(raw) ? (
            <>
              <div className="muted t-xs">{t("price.avgCheck")}</div>
              <div className="price">{raw.avgCheck == null ? t("price.checkSoon") : moneyParts(raw.avgCheck)[0]}</div>
            </>
          ) : self ? (
            <div className="price price-lg">{t("price.free")}</div>
          ) : exp.price == null ? (
            <div className="price">{t("price.request")}</div>
          ) : (
            <>
              <div className="muted t-xs">{[t("common.from"), price2].filter(Boolean).join(" ")}</div>
              <div className="price price-lg">{price}</div>
            </>
          )}
        </div>
        {self ? (
          <motion.button
            className="cta"
            whileTap={TAP}
            onClick={(e) => {
              if (!inRoute) flyToRoute({ from: e.currentTarget, image: exp.image });
              onToggleRoute(raw);
            }}
          >
            <Ticker value={inRoute ? t("card.inRoute") : t("card.addRoute")} />
          </motion.button>
        ) : (
          // своя страница брони у всех туров: есть кабинет — заявка агентству, нет — админу (03-bookings-without-cabinet.sql)
          <motion.button className="cta" whileTap={TAP} onClick={() => onBook(raw)}>{t("detail.pickDate")}</motion.button>
        )}
      </motion.div>
    </motion.div>
  );
}
