import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { OshHeader, PhraseStack, SosCard, TranslatorCard } from "../HomeBlocks";
import { TipsCard } from "../TipsParts.jsx";
import { DayCard } from "../DayCard.jsx";
import { MiniCards } from "../MiniCards.jsx";
import { EventsBell } from "../booking/EventsBell.jsx";
import { nearestTours, readyDays } from "../day-plan";
import { knownPosition } from "../routing";
import { inSeason } from "../tour-filter";
import { useContent } from "../content-context";
import { useSettings } from "../settings-context";

const PICKS = 8;

// прогулки города с фото: человек здесь и разрешал геолокацию — сначала ближние
function Picks({ onOpen, onAll }) {
  const { t } = useSettings();
  const { selfTours } = useContent();
  const [me, setMe] = useState(null);
  useEffect(() => {
    let live = true;
    knownPosition().then((p) => live && setMe(p));
    return () => {
      live = false;
    };
  }, []);
  const list = useMemo(() => nearestTours(selfTours.filter((x) => inSeason(x)), me).slice(0, PICKS), [selfTours, me]);
  if (!list.length) return null;
  return (
    <section className="home-sec">
      <div className="home-sec-head">
        <h2>{t(list[0].km == null ? "home.go" : "home.near")}</h2>
        <button type="button" className="text-btn" onClick={onAll}>{t("home.seeAll")}</button>
      </div>
      <MiniCards list={list} onOpen={onOpen} />
    </section>
  );
}

function ReadyDay({ onTake, onOpen }) {
  const { t } = useSettings();
  const { selfTours } = useContent();
  const [day] = useMemo(() => readyDays(selfTours, 1), [selfTours]);
  if (!day) return null;
  return (
    <section className="home-sec">
      <div className="home-sec-head"><h2>{t("day.title")}</h2></div>
      <div className="home-sec-pad"><DayCard day={day} title={t("day.sub")} onTake={onTake} onOpen={onOpen} /></div>
    </section>
  );
}

// 1. ГЛАВНАЯ: город и погода, поиск, куда сходить, готовый день, советы, фразы, переводчик, SOS
export function HomeView({ onOpenTips, onOpenTranslator, onOpenBooking, onSearch, onOpen, onAllTours, onTakeDay }) {
  const { t } = useSettings();
  const { city } = useContent();
  return (
    <div className="gyg-scroll home-view">
      <OshHeader key={city.id} city={city} bell={<EventsBell onOpen={onOpenBooking} />} />
      <button type="button" className="home-search" onClick={onSearch}>
        <Search size={18} aria-hidden /> {t("home.search")}
      </button>
      <Picks key={`picks-${city.id}`} onOpen={onOpen} onAll={onAllTours} />
      <ReadyDay onTake={onTakeDay} onOpen={onOpen} />
      <TipsCard onOpen={onOpenTips} />
      <PhraseStack />
      <TranslatorCard onOpen={onOpenTranslator} />
      <SosCard />
    </div>
  );
}
