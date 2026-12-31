// @ts-check
// Оплата брони картой: 10% от цены тура, но не меньше 150 сом (решение 19.12.2026, md/project.md).
// Это доход ViaMia; сам тур турист оплачивает агентству на месте.
// Та же формула на сервере — chargeAmount в supabase/functions/_shared/freedompay.js (совпадение проверяет freedompay.test.mjs).
const FEE_SHARE = 0.1;
const FEE_MIN_KGS = 150;

// в долларах, как все цены в приложении; округлено до целого сома
/** @param {number | null | undefined} totalUsd @param {number | null | undefined} kgsPerUsd @returns {number | null} */
export function bookingFeeUsd(totalUsd, kgsPerUsd) {
  if (!totalUsd || !kgsPerUsd || !(totalUsd > 0) || !(kgsPerUsd > 0)) return null;
  return Math.max(FEE_MIN_KGS, Math.round(totalUsd * kgsPerUsd * FEE_SHARE)) / kgsPerUsd;
}
