import { useEffect, useState } from "react";

// «Поделиться» ссылкой: системное окно, а где его нет (компьютер) — копируем. copied — две секунды показываем «скопировано»
export function useShareLink() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);
  async function share(title, url) {
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      /* человек закрыл окно «поделиться» */
    }
  }
  return [copied, share];
}
