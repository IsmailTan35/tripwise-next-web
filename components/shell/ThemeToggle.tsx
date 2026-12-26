"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { IconButton } from "@/components/ui";
import {
  applyTheme,
  readThemePreference,
  writeThemePreference,
  type ThemePreference,
} from "@/lib/theme";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Düğmeye her basışta sıradaki tercihe geçilir: sistem -> açık -> koyu -> sistem. */
const NEXT: Record<ThemePreference, ThemePreference> = {
  system: "light",
  light: "dark",
  dark: "system",
};

const META = {
  system: { icon: "monitor", label: "Tema: sistem ayarı (değiştirmek için tıklayın)" },
  light: { icon: "sun", label: "Tema: açık (değiştirmek için tıklayın)" },
  dark: { icon: "moon", label: "Tema: koyu (değiştirmek için tıklayın)" },
} as const;

/** Açık / koyu / sistem seçimi. Tercih localStorage'da saklanır. */
export function ThemeToggle() {
  const preference = useSyncExternalStore<ThemePreference>(
    subscribe,
    readThemePreference,
    () => "system",
  );

  // Geliştirmede Strict Mode <html> özniteliklerini sıfırlayabilir; yeniden uygula.
  // "system" seçiliyken işletim sistemi teması değişirse de izle.
  useLayoutEffect(() => {
    applyTheme(preference);
    if (preference !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [preference]);

  const meta = META[preference];
  return (
    <IconButton
      icon={meta.icon}
      label={meta.label}
      onClick={() => {
        writeThemePreference(NEXT[preference]);
        listeners.forEach((listener) => listener());
      }}
    />
  );
}
