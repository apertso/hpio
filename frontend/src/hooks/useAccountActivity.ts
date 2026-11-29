import { useEffect, useRef } from "react";
import userApi from "../api/userApi";

export default function useAccountActivity(token: string | null): void {
  const lastAttempt = useRef<{ token: string; time: number } | null>(null);

  useEffect(() => {
    if (!token) return;

    const record = (): void => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;

      const now = Date.now();
      if (lastAttempt.current?.token === token && now - lastAttempt.current.time < 60_000) return;
      lastAttempt.current = { token, time: now };

      void userApi.recordActivity(token).catch(() => {});
    };

    record();
    document.addEventListener("visibilitychange", record);
    window.addEventListener("focus", record);
    window.addEventListener("pointerdown", record, true);
    window.addEventListener("keydown", record, true);

    return () => {
      document.removeEventListener("visibilitychange", record);
      window.removeEventListener("focus", record);
      window.removeEventListener("pointerdown", record, true);
      window.removeEventListener("keydown", record, true);
    };
  }, [token]);
}
