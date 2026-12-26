import { supabase } from "./supabase";

// Жалобы (таблица reports, supabase/migrations/20261226120000_reports.sql). Общие для сайта и телефона.
// kind: "nearby" — id человека, "message" — id сообщения в чате брони, "review" — id отзыва.
// Чьё это и что написано, база берёт сама; повторная жалоба — та же, второй строки не будет.
export const REASONS = ["spam", "abuse", "fraud", "other"];

export async function sendReport({ kind, id }, reason) {
  if (!supabase) throw new Error("offline");
  const { error } = await supabase.rpc("report_content", { p_kind: kind, p_target: id, p_reason: reason });
  if (error) throw error;
}

// для модерации: неразобранные, старые сверху (читает только админ — RLS)
export async function fetchReports() {
  const { data, error } = await supabase.from("reports").select("id, kind, reason, context, body, created_at").is("resolved_at", null).order("created_at").limit(100);
  if (error) throw error;
  return data;
}

// remove — ещё и убрать то, на что жаловались
export async function resolveReport(id, remove) {
  const { error } = await supabase.rpc("resolve_report", { p_id: id, p_remove: remove });
  if (error) throw error;
}
