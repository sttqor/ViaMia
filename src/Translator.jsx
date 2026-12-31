import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, Check, ChevronLeft, Copy, Mic, Square, Volume2 } from "lucide-react";
import { displayName } from "./i18n";
import { useSettings } from "./settings-context";
import { LANGS, MAX_TEXT, speechLang, toLatin } from "./translate";
import { canDictate, useDictation } from "./useDictation.js";
import { canSpeak, useSpeak } from "./useSpeak.js";
import { useTranslator } from "./useTranslator.js";
import { TRAVEL_PHRASES, phraseTarget } from "./travel-phrases";
import "./Translator.css";

const EASE_OUT = [0.22, 1, 0.36, 1];
const READS_CYRILLIC = ["ru", "ky", "kk"];

// Переводчик-разговор: у каждой стороны свой язык и свой микрофон, перевод — на язык второй стороны
export function TranslatorScreen({ onBack }) {
  const { t, lang } = useSettings();
  const tr = useTranslator(lang);
  const mic = useDictation();
  const { speaking, speak, stop } = useSpeak();
  const [copied, setCopied] = useState(null); // какой перевод скопирован
  // перевод ниже поля: на маленьком экране сам выезжает на виду
  const resultRef = useRef(null);
  useEffect(() => {
    if (tr.result) resultRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [tr.result]);
  const nameOf = (code) => displayName("language", code, lang);

  function listen(i) {
    if (mic.listening) return mic.stop();
    stop(); // свой же голос в микрофон не нужен
    const pair = tr.speakAs(i);
    mic.start(speechLang(pair[0]), { onText: tr.type, onDone: (text) => tr.run(text, pair), onError: tr.setError });
  }
  const langSelect = (i) => (
    <select value={tr.langs[i]} onChange={(e) => tr.pick(i, e.target.value)} disabled={mic.listening} aria-label={t(tr.side === i ? "tr.from" : "tr.to")}>
      {LANGS.map((code) => (
        <option key={code} value={code}>{nameOf(code)}</option>
      ))}
    </select>
  );

  return (
    <motion.div className="gyg-scroll screen" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.32, ease: EASE_OUT }}>
      <div className="screen-head">
        <button className="icon-btn" onClick={onBack} aria-label={t("common.back")}>
          <ChevronLeft size={20} />
        </button>
        <span className="grow">
          <b>{t("tr.title")}</b>
          <span className="muted t-xs">{t("tr.sub")}</span>
        </span>
      </div>
      <div className="screen-body tr-body">
        <section>
          <h2 className="tr-head">{t("tr.ready")}</h2>
          <div className="tr-phrases">
            {TRAVEL_PHRASES.map((p) => {
              const to = phraseTarget(lang, tr.langs);
              return (
                <button key={p.en} type="button" className="pill" disabled={mic.listening} onClick={() => tr.show({ from: lang, to, text: p[lang], result: p[to] })}>
                  {p[lang]}
                </button>
              );
            })}
          </div>
        </section>
        <form
          className="tr-box"
          onSubmit={(e) => {
            e.preventDefault();
            mic.stop();
            tr.run();
          }}
        >
          <div className="tr-langs">
            {langSelect(0)}
            <button type="button" className="icon-btn" onClick={tr.turn} disabled={mic.listening} aria-label={`${t("tr.swap")}: ${nameOf(tr.from)} → ${nameOf(tr.to)}`}>
              <ArrowRight size={18} className={tr.side ? "is-back" : ""} />
            </button>
            {langSelect(1)}
          </div>
          <textarea className="tr-text" value={tr.text} onChange={(e) => tr.type(e.target.value)} maxLength={MAX_TEXT} rows={4} placeholder={t("tr.input")} aria-label={t("tr.input")} readOnly={mic.listening} dir="auto" />
          <button type="submit" className="cta" disabled={!tr.text.trim() || tr.busy || mic.listening}>
            {t("tr.go")}
          </button>
          {canDictate && (
            <>
              <div className="tr-mics" role="group" aria-label={t("tr.mic")}>
                {tr.langs.map((code, i) => {
                  const on = mic.listening && tr.side === i;
                  return (
                    <button key={i} type="button" className={`tr-mic ${on ? "is-on" : ""}`} onClick={() => listen(i)} disabled={mic.listening && !on} aria-label={`${t(on ? "tr.stop" : "tr.mic")}: ${nameOf(code)}`}>
                      {on ? <Square size={18} fill="currentColor" /> : <Mic size={20} />}
                      <span>{nameOf(code)}</span>
                    </button>
                  );
                })}
              </div>
              <p className="tr-hint" role="status">{t(mic.listening ? "tr.listening" : "tr.talk", { lang: nameOf(tr.from) })}</p>
            </>
          )}
        </form>

        <div aria-live="polite">
          {tr.busy && <div className="tr-result is-busy">…</div>}
          {tr.error && <p className="tr-error">{t(`tr.err.${tr.error}`)}</p>}
          {tr.result && (
            <div className="tr-result" ref={resultRef}>
              <p lang={tr.to} dir="auto">{tr.result}</p>
              {["ky", "ru"].includes(tr.to) && !READS_CYRILLIC.includes(lang) && <p className="tr-latin">{toLatin(tr.result, tr.to)}</p>}
              <div className="tr-result-actions">
                {canSpeak && (
                  <button type="button" onClick={() => speak("tr", tr.result, tr.to)} className={speaking ? "is-on" : ""} aria-label={t("phrase.listen")}>
                    <Volume2 size={20} />
                  </button>
                )}
                <button type="button" onClick={() => navigator.clipboard.writeText(tr.result).then(() => setCopied(tr.result), () => {})} aria-label={t(copied === tr.result ? "tr.copied" : "tr.copy")}>
                  {copied === tr.result ? <Check size={20} /> : <Copy size={20} />}
                </button>
              </div>
            </div>
          )}
        </div>
        {tr.history.length > 0 && (
          <section>
            <div className="row between">
              <h2 className="tr-head">{t("tr.history")}</h2>
              <button type="button" className="text-btn text-btn-muted" onClick={tr.clearHistory}>{t("tr.clear")}</button>
            </div>
            <div className="card">
              {tr.history.map((h) => (
                <button key={`${h.from}-${h.to}-${h.text}`} type="button" className="list-row" disabled={mic.listening} onClick={() => tr.show(h)}>
                  <span className="grow">
                    <span className="list-row-title">{h.result}</span>
                    <span className="list-row-sub">{h.text}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
        <p className="muted t-xs">{t("tr.note")}</p>
      </div>
    </motion.div>
  );
}
