"use client";

import { useSyncExternalStore } from "react";

/**
 * Saniyede bir ilerleyen ortak saat. Tek bir zamanlayıcı tüm aboneleri besler;
 * son abone ayrılınca durur.
 */
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  timer ??= setInterval(() => listeners.forEach((notify) => notify()), 1000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => Math.floor(Date.now() / 1000);
const getServerSnapshot = () => null;

/**
 * Şimdiki zaman (epoch saniye); saniyede bir yeniden çizdirir. Sunucuda ve
 * hydration sırasında null döner (önceden üretilmiş sayfadaki "şimdi" eski kalırdı).
 */
export function useNowSeconds(): number | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Bir ana kalan süre (saniye, en az 0). Hedef yoksa ya da saat henüz hazır
 * değilse null döner.
 */
export function useSecondsUntil(iso: string | null | undefined): number | null {
  const now = useNowSeconds();
  if (!iso || now === null) return null;
  return Math.max(0, Math.ceil(Date.parse(iso) / 1000) - now);
}
