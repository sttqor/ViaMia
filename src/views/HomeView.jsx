import { OshHeader, PhraseStack, SosCard, TranslatorCard } from "../HomeBlocks";
import { TipsCard } from "../TipsParts.jsx";
import { EventsBell } from "../booking/EventsBell.jsx";
import { useContent } from "../content-context";

// 1. ГЛАВНАЯ: город и погода, советы (стол с предметами), фразы, переводчик, SOS
export function HomeView({ onOpenTips, onOpenTranslator, onOpenBooking }) {
  const { city } = useContent();
  return (
    <div className="gyg-scroll home-view">
      <OshHeader key={city.id} city={city} bell={<EventsBell onOpen={onOpenBooking} />} />
      <TipsCard onOpen={onOpenTips} />
      <PhraseStack />
      <TranslatorCard onOpen={onOpenTranslator} />
      <SosCard />
    </div>
  );
}
