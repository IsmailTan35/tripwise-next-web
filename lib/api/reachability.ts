/**
 * API'ye ulaşılıp ulaşılamadığının paylaşılan durumu. İstemci her isteğin
 * sonucunda günceller; kabuktaki uyarı şeridi `useSyncExternalStore` ile okur.
 */

export type Reachability = "unknown" | "online" | "offline";

let current: Reachability = "unknown";
const listeners = new Set<() => void>();

export function getReachability(): Reachability {
  return current;
}

export function setReachability(next: Reachability): void {
  if (next === current) return;
  current = next;
  listeners.forEach((listener) => listener());
}

export function subscribeReachability(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
