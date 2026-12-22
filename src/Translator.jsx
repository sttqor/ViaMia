import { useState } from "react";
import { motion } from "motion/react";
import { Check, ChevronLeft, Copy, Mic, Square, Volume2 } from "lucide-react";
import { displayName } from "./i18n";
import { useSettings } from "./settings-context";
import { MAX_TEXT, SOURCES, TARGETS, speechLang, toLatin } from "./translate";
import { canDictate, useDictation } from "./useDictation.js";
import { canSpeak, useSpeak } from "./useSpeak.js";
import { useTranslator } from "./useTranslator.js";
import "./Translator.css";

const EASE_OUT = [0.22, 1, 0.36, 1];
const READS_CYRILLIC = ["ru", "ky", "kk"];

// Переводчик: текст или голос на любом языке → кыргызский или русский
export function TranslatorScreen({ onBack }) {
  const { t, lang } = useSettings();
  const tr = useTranslator(lang);
  const mic = useDictation();
  const { speaking, speak, stop } = useSpeak();
  const [copied, setCopied] = useState(null); // какой перевод скопирован
  const nameOf = (code) => displayName("language", code, lang);
  const heardLang = tr.from === "auto" ? lang : tr.from; // микрофон сам язык не узнаёт

  function listen() {
    if (mic.listening) return mic.stop();
    stop(); // свой же голос в микрофон не нужен
    tr.type("");
    mic.start(speechLang(heardLang), { onText: tr.type, onDone: (text) => tr.run(text, heardLang), onError: tr.setError });
  }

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
        <form
          className="tr-box"
          onSubmit={(e) => {
            e.preventDefault();
            mic.stop();
            tr.run();
          }}
        >
          <label className="tr-from">
            <span>{t("tr.from")}</span>
            <select value={tr.from} onChange={(e) => tr.pickFrom(e.target.value)} disabled={mic.listening}>
              <option value="auto">{t("tr.auto")}</option>
              {SOURCES.map((code) => (
                <option key={code} value={code}>{nameOf(code)}</option>
              ))}
            </select>
          </label>
          <textarea className="tr-text" value={tr.text} onChange={(e) => tr.type(e.target.value)} maxLength={MAX_TEXT} rows={4} placeholder={t("tr.input")} aria-label={t("tr.input")} readOnly={mic.listening} dir="auto" />
          <div className="tr-actions">
            {canDictate && (
              <button type="button" className={`tr-mic ${mic.listening ? "is-on" : ""}`} onClick={listen} aria-label={t(mic.listening ? "tr.stop" : "tr.mic")}>
                {mic.listening ? <Square size={18} fill="currentColor" /> : <Mic size={22} />}
              </button>
            )}
            <button type="submit" className="cta" disabled={!tr.text.trim() || tr.busy || mic.listening}>
              {t("tr.go")}
            </button>
          </div>
          {canDictate && <p className="tr-hint" role="status">{t(mic.listening ? "tr.listening" : "tr.micLang", { lang: nameOf(heardLang) })}</p>}
        </form>

        <div className="tr-to" role="group" aria-label={t("tr.to")}>
          {TARGETS.map((code) => (
            <button key={code} type="button" className="chip" aria-pressed={tr.to === code} onClick={() => tr.pickTo(code)}>
              {nameOf(code)}
            </button>
          ))}
        </div>

        <div aria-live="polite">
          {tr.busy && <div className="tr-result is-busy">…</div>}
          {tr.error && <p className="tr-error">{t(`tr.err.${tr.error}`)}</p>}
          {tr.result && (
            <div className="tr-result">
              <p lang={tr.to}>{tr.result}</p>
              {!READS_CYRILLIC.includes(lang) && <p className="tr-latin">{toLatin(tr.result, tr.to)}</p>}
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
        <p className="muted t-xs">{t("tr.note")}</p>
      </div>
    </motion.div>
  );
}
