import { useEffect, useState } from "react";

// список с сервера для вкладок модерации: null — грузится, load() — перечитать
export function useList(fetcher) {
  const [list, setList] = useState(null);
  const [error, setError] = useState(false);
  const [key, setKey] = useState(0);
  useEffect(() => {
    let off = false;
    fetcher()
      .then((d) => {
        if (off) return;
        setError(false);
        setList(d);
      })
      .catch((err) => {
        console.warn(err);
        if (!off) setError(true);
      });
    return () => {
      off = true;
    };
  }, [fetcher, key]);
  return { list, error, load: () => setKey((k) => k + 1) };
}
