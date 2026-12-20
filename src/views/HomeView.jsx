import { OshHeader, PhraseStack, SosCard, TranslatorCard } from "../HomeBlocks";
import { TipsCard } from "../TipsParts.jsx";
import { EventsBell } from "../booking/EventsBell.jsx";

// 1. ГЛАВНАЯ: Ош и погода, советы (стол с предметами), фразы, переводчик, SOS
export function HomeView({ onOpenTips, onOpenTranslator, onOpenBooking }) {
  return (
    <div className="gyg-scroll home-view">
      <div className="home-bell"><EventsBell onOpen={onOpenBooking} /></div>
      <OshHeader />
      <TipsCard onOpen={onOpenTips} />
      <PhraseStack />
      <TranslatorCard onOpen={onOpenTranslator} />
      <SosCard />
    </div>
  );
}
