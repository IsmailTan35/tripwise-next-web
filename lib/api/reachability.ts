/**
 * Shared state of whether the API is reachable. The client updates it with the
 * outcome of every request; the banner in the shell reads it with `useSyncExternalStore`.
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
