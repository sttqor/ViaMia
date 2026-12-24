import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { useSettings } from "../../../src/settings-context";
import { cancelPaidBooking, fetchPayments } from "../../../src/agency/agency-api";
import { Button } from "../ui";
import { Card, Row, StatusBadge, Title, Txt } from "./ui";

// оплаты в модерации — как src/agency/PaymentsTab.jsx
export function PaymentsTab() {
  const { t, fmtDate } = useSettings();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let off = false;
    fetchPayments()
      .then((d) => !off && setData(d))
      .catch((err) => {
        console.warn(err);
        if (!off) setError("ag.loadError");
      });
    return () => {
      off = true;
    };
  }, [reload]);

  async function cancel(id) {
    setBusy(id);
    setError(null);
    try {
      await cancelPaidBooking(id);
      setReload((x) => x + 1);
    } catch (err) {
      console.warn(err);
      setError("ag.saveError");
    } finally {
      setBusy(null);
    }
  }
  const ask = (id) =>
    Alert.alert(t("adm.p.cancel"), t("adm.p.confirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("adm.p.cancel"), style: "destructive", onPress: () => cancel(id) },
    ]);

  return (
    <>
      <Txt kind="small">{t("adm.p.hint")}</Txt>
      {error ? <Txt kind="error">{t(error)}</Txt> : null}
      {!data && !error ? <Txt kind="muted">{t("ag.loading")}</Txt> : null}
      {data?.refunds.length > 0 ? <Title>{t("adm.p.refunds")}</Title> : null}
      {data?.refunds.map(({ id, payload: p }) => (
        <Card key={id} style={{ gap: 4 }}>
          <Txt kind="bold">{`${p.amount} ${p.currency} · ${t(`adm.p.${p.why}`)}`}</Txt>
          <Txt>{`${p.tour} · ${fmtDate(p.date)} · ${p.code}`}</Txt>
          <Txt kind="small">{`${t("adm.p.payment")}: ${p.payment}`}</Txt>
        </Card>
      ))}
      {data ? <Title>{t("adm.p.paid")}</Title> : null}
      {data?.paid.length === 0 ? <Card><Txt kind="muted">{t("adm.empty")}</Txt></Card> : null}
      {data?.paid.map((b) => (
        <Card key={b.id} style={{ gap: 4 }}>
          <Row>
            <Txt kind="bold" style={{ flex: 1 }}>{b.tour?.title || b.tour_id}</Txt>
            <StatusBadge kind="bk" status={b.status} />
          </Row>
          <Txt>{[b.agency?.name, fmtDate(b.date), b.name, b.contact].filter(Boolean).join(" · ")}</Txt>
          <Txt kind="small">{`${b.paid_amount} ${b.paid_currency} · ${b.code} · ${t("adm.p.payment")}: ${b.payment_id}`}</Txt>
          {b.status === "confirmed" ? <Button secondary title={t("adm.p.cancel")} disabled={busy === b.id} onPress={() => ask(b.id)} /> : null}
        </Card>
      ))}
    </>
  );
}
