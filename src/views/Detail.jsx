import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Globe, ListChecks, MapPin, MessageSquare, Navigation, Package, Sparkles, Users } from "lucide-react";
import { useAuth } from "../auth-context";
import { LoginScreen } from "../Login.jsx";
import { TourReviews } from "../Reviews.jsx";
import { AgencyProfile } from "../AgencyProfile.jsx";
import { durationMinutes } from "../i18n";
import { useSettings } from "../settings-context";
import { flyToRoute } from "../flyToRoute";
import { SPRING, SCREEN_IN, STAGGER, RISE, HERO_IMG, TAP, safeHttp } from "../components/shared";
import { SaveHeart, Ticker, StarRow } from "../components/ui.jsx";

// раскрывающаяся строка «иконка · заголовок · стрелка», как список свойств у товара
function Fold({ icon: Icon, title, open, onToggle, children }) {
  return (
    <div className="fold">
      <button className="fold-head" onClick={onToggle} aria-expanded={open}>
        <Icon size={18} />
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

// 5. ДЕТАЛЬНЫЙ ЭКРАН И БРОНИРОВАНИЕ
export function Detail({ exp: raw, saved, inRoute, onBack, onToggleSave, onToggleRoute, onBook, onOpenMap, onOpenTour, authorName }) {
  const { user, enabled: authOn } = useAuth();
  const [askLogin, setAskLogin] = useState(false);
  const [showAgency, setShowAgency] = useState(false);
  const [open, setOpen] = useState("whats");
  const fold = (key) => ({ open: open === key, onToggle: () => setOpen((o) => (o === key ? null : key)) });
  const { t, loc, moneyParts, plural, fmtDuration } = useSettings();
  const exp = loc(raw);
  const self = !!raw.selfGuided;
  const photos = raw.images?.length ? raw.images : [exp.image].filter(Boolean);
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
    <motion.div className="gyg-scroll screen" {...SCREEN_IN}>
      <div className="detail-media">
        <motion.img src={exp.image} alt="" {...HERO_IMG} />
        <button className="icon-btn detail-back" onClick={onBack} aria-label={t("common.back")}>
          <ChevronLeft size={20} />
        </button>
        <button className="save-btn detail-save" onClick={() => onToggleSave(exp.id)} aria-label={saved ? t("common.unsave") : t("common.save")}>
          <SaveHeart saved={saved} />
        </button>
      </div>
      <motion.div className="screen-body" variants={STAGGER} initial="hidden" animate="show">
        <motion.div variants={RISE} className="kicker">{exp.type} · {exp.place}</motion.div>
        <motion.h1 variants={RISE} className="detail-title">{exp.title}</motion.h1>
        <motion.div variants={RISE} className="row wrap gap-14 mb-12 muted">
          <StarRow rating={exp.rating} />
          {exp.reviews > 0 && <span>{plural("pl.reviews", exp.reviews)}</span>}
          <span className="row gap-4"><Clock size={14} /> {fmtDuration(durationMinutes(exp.duration))}</span>
        </motion.div>
        <motion.div variants={RISE} className="detail-chips">
          {exp.freeCancel && <span className="detail-chip green">{t("detail.freeCancel")}</span>}
          {exp.group && <span className="detail-chip"><Users size={13} /> {exp.group}</span>}
          {exp.lang && <span className="detail-chip"><Globe size={13} /> {exp.lang}</span>}
        </motion.div>
        <motion.p variants={RISE} className="body-text">{exp.description}</motion.p>
        {photos.length > 1 && (
          <div className="detail-gallery mb-16">
            {photos.map((src, i) => (
              <img key={src} src={src} alt={`${exp.place} ${i + 1}/${photos.length}`} loading="lazy" />
            ))}
          </div>
        )}
        <div className="folds mb-16">
          {exp.highlights?.length > 0 && (
            <Fold icon={Sparkles} title={t("detail.whatsOn")} {...fold("whats")}>
              <ul className="check-list">
                {exp.highlights.map((h) => <li key={h}><Check size={15} color="var(--terracotta)" /> {h}</li>)}
              </ul>
            </Fold>
          )}
          {exp.includes?.length > 0 && (
            <Fold icon={Package} title={t("detail.includes")} {...fold("inc")}>
              <div className="detail-chips">
                {exp.includes.map((i) => <span key={i} className="detail-chip">{i}</span>)}
              </div>
            </Fold>
          )}
          <Fold icon={MapPin} title={t(self ? "detail.start" : "detail.meeting")} {...fold("meet")}>
            <div className="muted mb-12">{exp.meeting}</div>
            {exp.lat != null && exp.lng != null && (
              <motion.button className="cta ghost detail-open-map" whileTap={TAP} onClick={() => onOpenMap(raw)}>
                <Navigation size={16} /> {t("detail.openMap")}
              </motion.button>
            )}
          </Fold>
          {!self && (
            <Fold icon={ListChecks} title={t("detail.howTitle")} {...fold("how")}>
              <ol className="how-steps">
                <li>{t("detail.how1")}</li>
                <li>{t("detail.how2")}</li>
                <li>{t(exp.freeCancel ? "detail.how3cancel" : "detail.how3")}</li>
              </ol>
            </Fold>
          )}
        </div>
        {!self && exp.agencyName && (
          <motion.button variants={RISE} className="card organizer mb-16" onClick={() => toggleAgency(true)} aria-label={t("org.open", { name: exp.agencyName })}>
            <div className="row gap-12">
              {raw.agencyLogo ? (
                <img className="agency-logo" src={raw.agencyLogo} alt="" />
              ) : (
                <div className="agency-logo">{exp.agencyName.slice(0, 1)}</div>
              )}
              <div className="grow">
                <span className="muted t-xs">{t("detail.organizer")}</span>
                <b className="t-md">{exp.agencyName}</b>
              </div>
              {raw.agencyVerified && (
                <span className="mode-label self"><BadgeCheck size={13} /> {t("label.verified")}</span>
              )}
              <ChevronRight size={18} className="muted" />
            </div>
            <div className="muted t-sm mt-8">{t(raw.agencyVerified ? "detail.verifiedText" : "detail.fromSite")}</div>
            <div className="org-more mt-8">{t("org.more")} →</div>
          </motion.button>
        )}
        <div className="row mb-8"><MessageSquare size={16} /> <b>{t("detail.reviews")}</b></div>
        <TourReviews tourId={raw.id} authorName={authorName} onLogin={() => setAskLogin(true)} />
        {!self && safeHttp(exp.url) && (
          <a className="route-link mt-12" href={safeHttp(exp.url)} target="_blank" rel="noopener noreferrer">
            {t("detail.agencySite", { name: exp.agencyName || "" })} →
          </a>
        )}
      </motion.div>
      <motion.div
        className="sticky-buy"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ ...SPRING, delay: 0.15 }}
      >
        <div>
          {self ? (
            <div className="price price-lg">{t("price.free")}</div>
          ) : exp.price == null ? (
            <div className="price">{t("price.request")}</div>
          ) : (
            <>
              <div className="muted t-xs">{t("common.from")}</div>
              <div className="price price-lg">{moneyParts(exp.price)[0]}</div>
              {moneyParts(exp.price)[1] && <div className="muted t-xs">{moneyParts(exp.price)[1]}</div>}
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
        ) : !raw.agencyId && safeHttp(exp.url) ? (
          // у тура с сайта нет агентства в ViaMia — заявку некому принять, бронь на их сайте
          <a className="cta" href={safeHttp(exp.url)} target="_blank" rel="noopener noreferrer">{t("detail.bookOnSite")}</a>
        ) : (
          <motion.button className="cta" whileTap={TAP} onClick={() => onBook(raw)}>{t("detail.pickDate")}</motion.button>
        )}
      </motion.div>
    </motion.div>
  );
}
