import { useState } from "react";
import { Text, View } from "react-native";
import { useSettings } from "../../src/settings-context";
import { REASONS, sendReport } from "../../src/reports-api";
import { BellSheet } from "./booking/BellSheet";
import { Button } from "./ui";
import { FONT, useColors } from "./theme";

// «Пожаловаться» — как src/ReportDialog.jsx. target — { kind, id } или null (закрыто)
export function ReportSheet({ target, onClose }) {
  const { t } = useSettings();
  const c = useColors();
  // состояние — к своей жалобе: новая начинается с причин, а закрытая, пока лист уезжает, не мигает ими
  const [last, setLast] = useState({ target: null, state: null });
  const state = target && last.target !== target ? null : last.state; // null | "busy" | "sent" | "error"
  const setState = (next) => setLast({ target, state: next });
  async function pick(reason) {
    setState("busy");
    try {
      await sendReport(target, reason);
      setState("sent");
    } catch (err) {
      console.warn("Жалоба не ушла", err);
      setState("error");
    }
  }
  return (
    <BellSheet open={Boolean(target)} onClose={onClose}>
      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={{ ...FONT.heavy, fontSize: 17, color: c.ink }}>{t(state === "sent" ? "rep.sent" : "rep.title")}</Text>
        {state === "sent" ? null : REASONS.map((r) => <Button key={r} secondary title={t(`rep.${r}`)} disabled={state === "busy"} onPress={() => pick(r)} />)}
        {state === "error" ? <Text accessibilityRole="alert" style={{ ...FONT.bold, fontSize: 13, color: c.danger }}>{t("rep.err")}</Text> : null}
        <Button secondary={state !== "sent"} title={t(state === "sent" ? "map.poi.close" : "common.cancel")} onPress={onClose} />
      </View>
    </BellSheet>
  );
}
