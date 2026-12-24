// Возврат со страницы Freedom Pay (адреса задаёт supabase/functions/pay-init): /?paid=КОД или /?payfail=КОД,
// &app=1 — платили из приложения. Это только «куда вернуться»: оплачено или нет, решает база.
export function parsePayReturn(search) {
  const params = new URLSearchParams(search);
  const ok = params.has("paid");
  const code = (params.get(ok ? "paid" : "payfail") || "").match(/^[\w-]+/)?.[0];
  return code ? { code, ok, app: params.has("app") } : null;
}
