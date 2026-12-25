import { useEffect, useState } from "react";
import { fetchPayQuote, startPayment } from "./api";
import { onResume } from "./supabase";
import { useSettings } from "./settings-context";

// Кнопка «Оплатить бронь» в билете (сайт и телефон). Сумма на ней — с сервера, ровно та, что спишется:
// живой курс приложения с курсом оплаты не совпадает. openUrl — как открыть страницу Freedom Pay.
export function usePayment(bookingId, canPay, openUrl, { app = false } = {}) {
  const { money, kgsToUsd } = useSettings();
  const [quote, setQuote] = useState(null);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState(false);

  useEffect(() => {
    if (!canPay) return undefined;
    let off = false;
    // этот же запрос сверяет прежний счёт: оплачен, а уведомление потерялось — сервер отметит бронь
    const load = () =>
      fetchPayQuote(bookingId)
        .then((q) => !off && setQuote({ ...q, id: bookingId }))
        .catch((err) => console.warn("Сумма брони не пришла", err)); // кнопка работает и без неё: сумма есть на странице оплаты
    load();
    const stop = onResume(load); // вернулись со страницы оплаты
    return () => {
      off = true;
      stop();
    };
  }, [bookingId, canPay]);

  async function pay() {
    setPaying(true);
    setPayError(false);
    try {
      await openUrl(await startPayment(bookingId, { app }));
    } catch (err) {
      console.warn("Оплата не началась", err);
      setPayError(true);
    } finally {
      setPaying(false);
    }
  }

  const known = Boolean(quote) && quote.id === bookingId;
  const feeText = known ? money(quote.currency === "KGS" ? kgsToUsd(quote.amount) : quote.amount) : "…";
  return { feeText, paying, payError, pay };
}
