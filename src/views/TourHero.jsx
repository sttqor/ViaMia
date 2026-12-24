import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { X } from "lucide-react";
import { useBackClose } from "../useBackClose.js";
import { useSettings } from "../settings-context";
import { HERO_IMG } from "../components/shared";

const MIN = 220; // высота сжатой шапки, та же в .tour-hero (screens.css)
const pageOf = (el) => Math.round(el.scrollLeft / (el.clientWidth || 1));
const goTo = (el, i, behavior = "smooth") => el?.scrollTo({ left: i * el.clientWidth, behavior });

function Dots({ n, at }) {
  if (n < 2) return null;
  return (
    <span className="tour-dots" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <i key={i} className={i === at ? "on" : undefined} />)}
    </span>
  );
}

// фото во весь экран: счётчик, крестик, листание пальцем и стрелками, точки
function PhotoViewer({ photos, start, title, onClose }) {
  const { t } = useSettings();
  const [at, setAt] = useState(start);
  const track = useRef(null);
  const closeBtn = useRef(null);
  const close = useBackClose(true, () => onClose(pageOf(track.current)));

  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    goTo(track.current, start, "instant");
    closeBtn.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, [start]);

  const onKey = (e) => {
    if (e.key === "Escape") close();
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) {
      e.preventDefault();
      goTo(track.current, Math.min(photos.length - 1, Math.max(0, at + step)));
    }
    // в окне одна кнопка — фокус из него не уходит
    if (e.key === "Tab") e.preventDefault();
  };

  return createPortal(
    <motion.div className="photo-viewer" role="dialog" aria-modal="true" aria-label={title} onKeyDown={onKey} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.2 }}>
      <div className="tour-photos" ref={track} onScroll={(e) => setAt(pageOf(e.currentTarget))}>
        {photos.map((src, i) => <img key={src} src={src} alt={`${title} ${i + 1}`} />)}
      </div>
      <div className="photo-count" aria-live="polite">{`${at + 1} / ${photos.length}`}</div>
      <button ref={closeBtn} className="photo-close" onClick={close} aria-label={t("photo.close")}><X size={22} /></button>
      <Dots n={photos.length} at={at} />
    </motion.div>,
    document.body
  );
}

// Фото тура на весь экран: при прокрутке сжимается в шапку, название уменьшается вместе с ним.
// Держатель липкий и нулевой высоты, поэтому сжатие не двигает прокрутку, а текст идёт под нижним краем фото.
export function TourHero({ photos, title, facts, children }) {
  const { t } = useSettings();
  const [at, setAt] = useState(0);
  const [viewer, setViewer] = useState(null); // номер открытого фото
  const hold = useRef(null);
  const space = useRef(null);
  const track = useRef(null);

  useEffect(() => {
    const fold = () => {
      const y = Math.max(0, window.scrollY);
      const p = Math.min(1, y / Math.max(1, space.current.offsetHeight - MIN));
      hold.current.style.setProperty("--y", `${y}px`);
      hold.current.style.setProperty("--p", p);
    };
    fold();
    window.addEventListener("scroll", fold, { passive: true });
    window.addEventListener("resize", fold);
    return () => {
      window.removeEventListener("scroll", fold);
      window.removeEventListener("resize", fold);
    };
  }, []);

  return (
    <>
      <div className="tour-hold" ref={hold}>
        <header className="tour-hero">
          <motion.div className="tour-photos" ref={track} {...HERO_IMG} onScroll={(e) => setAt(pageOf(e.currentTarget))}>
            {photos.map((src, i) => (
              <button key={src} onClick={() => setViewer(i)} aria-label={t("photo.open", { n: i + 1, total: photos.length })}>
                <img src={src} alt="" loading={i ? "lazy" : undefined} draggable="false" />
              </button>
            ))}
          </motion.div>
          <div className="tour-cap">
            <h1>{title}</h1>
            <div><span className="tour-facts">{facts}</span><Dots n={photos.length} at={at} /></div>
          </div>
          {children}
        </header>
      </div>
      <div className="tour-space" ref={space} />
      {viewer != null && (
        <PhotoViewer
          photos={photos}
          start={viewer}
          title={title}
          onClose={(i) => {
            setViewer(null);
            goTo(track.current, i, "instant");
          }}
        />
      )}
    </>
  );
}
