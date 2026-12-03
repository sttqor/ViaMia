import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { BadgeCheck, ChevronLeft, ChevronRight, Globe } from "lucide-react";
import { useSettings } from "./settings-context";
import { useContent } from "./content-context";
import { agencyToursOf, fetchAgencyPublic, siteOf } from "./agencies";
import { avgRating, fetchReviewsForTours } from "./reviews-api";
import { ReviewItem, Stars } from "./Reviews.jsx";
import { SCREEN_IN, priceText } from "./components/shared";

// профиль агентства из тура: о нём, все его туры, отзывы обо всех турах
export function AgencyProfile({ tour, onBack, onOpenTour }) {
  const { t, loc, money, plural } = useSettings();
  const { tours: all } = useContent();
  const tours = agencyToursOf(all, { id: tour.agencyId, name: tour.agencyName });
  const ids = tours.map((x) => x.id).join(",");
  const [info, setInfo] = useState(null);
  const [rev, setRev] = useState({ list: [], loading: true });

  useEffect(() => {
    let alive = true;
    fetchAgencyPublic(tour.agencyId).then((a) => alive && setInfo(a));
    return () => {
      alive = false;
    };
  }, [tour.agencyId]);
  useEffect(() => {
    let alive = true;
    fetchReviewsForTours(ids ? ids.split(",") : []).then((s) => alive && setRev({ ...s, loading: false }));
    return () => {
      alive = false;
    };
  }, [ids]);

  const name = info?.name || tour.agencyName;
  const logo = info?.logo_url || tour.agencyLogo;
  const verified = info?.verified ?? tour.agencyVerified;
  const site = info?.website || (tour.agencyId ? null : siteOf(tour.url));
  const avg = avgRating(rev.list);
  const byId = new Map(tours.map((x) => [x.id, x]));

  return (
    <motion.div className="gyg-scroll screen" {...SCREEN_IN}>
      <div className="screen-head">
        <button className="icon-btn" onClick={onBack} aria-label={t("common.back")}>
          <ChevronLeft size={20} />
        </button>
        <b className="grow">{t("detail.organizer")}</b>
      </div>
      <div className="screen-body">
        <div className="org-hero">
          {logo ? <img className="agency-logo org-logo" src={logo} alt="" /> : <div className="agency-logo org-logo">{name.slice(0, 1)}</div>}
          <h1 className="detail-title org-name">{name}</h1>
          {verified && <span className="mode-label self"><BadgeCheck size={13} /> {t("label.verified")}</span>}
          <div className="row wrap gap-8 muted t-sm org-stats">
            <span>{plural("pl.tours", tours.length)}</span>
            {avg != null && (
              <span className="row gap-4"><b>{avg.toFixed(1)}</b> <Stars value={Math.round(avg)} size={14} /> · {plural("pl.reviews", rev.list.length)}</span>
            )}
          </div>
        </div>
        {info?.about && <p className="body-text">{info.about}</p>}
        {site && (
          <a className="route-link org-site mb-16" href={site} target="_blank" rel="noopener noreferrer">
            <Globe size={14} /> {t("org.site")} →
          </a>
        )}

        <h2 className="org-h">{t("org.tours")}</h2>
        <div className="org-tours mb-16">
          {tours.map((x) => {
            const e = loc(x);
            return (
              <button key={x.id} className="org-tour" onClick={() => onOpenTour(x)}>
                {e.image ? <img src={e.image} alt="" loading="lazy" /> : <span className="org-tour-ph" />}
                <span className="grow">
                  <b>{e.title}</b>
                  <span className="muted t-sm">{priceText(e, t, money)}</span>
                </span>
                <ChevronRight size={18} className="muted" />
              </button>
            );
          })}
        </div>

        <h2 className="org-h">{t("org.reviews")}</h2>
        <div className="rev-list">
          {rev.loading ? (
            <div className="muted t-sm">…</div>
          ) : rev.list.length === 0 ? (
            <div className="muted t-sm">{t("detail.noReviews")}</div>
          ) : (
            rev.list.map((r) => {
              const x = byId.get(r.tour_id);
              return <ReviewItem key={r.id} r={r} title={x ? `${r.author_name || t("rev.anon")} · ${loc(x).title}` : undefined} onOpen={x ? () => onOpenTour(x) : undefined} />;
            })
          )}
        </div>
      </div>
    </motion.div>
  );
}
