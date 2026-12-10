import { useEffect, useRef } from "react";

/** Muat ulang diam-diam tiap `intervalMs` (default 5 detik), dan saat tab browser kembali aktif. */
export default function useLiveRefresh(refresh, intervalMs = 5000) {
  const ref = useRef(refresh);
  ref.current = refresh;

  useEffect(() => {
    const tick = () => {
      if (document.hidden) return;
      ref.current?.();
    };
    const id = window.setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [intervalMs]);
}
