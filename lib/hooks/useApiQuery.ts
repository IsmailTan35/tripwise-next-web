"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isAbortError } from "@/lib/api";

export type ApiQuery<T> = {
  data: T | undefined;
  error: unknown;
  /** İlk yükleme ya da anahtar değiştikten sonraki yükleme sürüyor. */
  loading: boolean;
  /** Aynı anahtarla yeniden ister ("Yeniden dene" düğmesi için). */
  reload: () => void;
};

type State<T> = { key: string | null; epoch: number; data?: T; error?: unknown };

/**
 * Bir GET isteğini bileşene bağlar: anahtar değişince yeniden ister, önceki
 * isteği iptal eder, yükleniyor/hata/veri durumlarını döndürür.
 *
 *   const trips = useApiQuery(`trips:${qs}`, (signal) => searchTrips(query, signal));
 *
 * `key` null ise istek atılmaz (ör. zorunlu parametre eksikken). Önbellek
 * yoktur; bu ölçekte bilinçli olarak eklenmedi (SWR/React Query bağımlılığı yok).
 */
export function useApiQuery<T>(
  key: string | null,
  fetcher: (signal: AbortSignal) => Promise<T>,
): ApiQuery<T> {
  const [state, setState] = useState<State<T>>({ key: null, epoch: 0 });
  const [epoch, setEpoch] = useState(0);

  // Fetcher her render'da yeni bir işlev olabilir; etkiyi yalnızca anahtar tetiklesin.
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    fetcherRef.current(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ key, epoch, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted && !isAbortError(error)) setState({ key, epoch, error });
      },
    );
    return () => controller.abort();
  }, [key, epoch]);

  const reload = useCallback(() => setEpoch((n) => n + 1), []);

  // Durum güncel anahtara ve denemeye aitse geçerlidir; değilse yükleniyor sayılır.
  const current = key !== null && state.key === key && state.epoch === epoch;
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : undefined,
    loading: key !== null && !current,
    reload,
  };
}
