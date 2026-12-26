"use client";

import Link from "next/link";
import { Icon } from "@/components/ui";
import { addDays } from "@/lib/format";
import { useToday } from "@/lib/hooks/useToday";
import { tripsHref } from "./search-params";

/** Seed'de doğrudan seferi olan hatlar (API'nin örnek verisiyle uyumlu). */
const ROUTES = [
  { origin: "İzmir", destination: "Ankara" },
  { origin: "İstanbul", destination: "Ankara" },
  { origin: "İstanbul", destination: "İzmir" },
  { origin: "Ankara", destination: "Adana" },
];

/** Ana sayfadaki hazır aramalar: yarın için tek tıkla sefer listesi. */
export function PopularRoutes() {
  const today = useToday();
  // Sunucuda "bugün" bilinmez (bkz. useToday); bağlantılar istemcide tamamlanır.
  const date = today ? addDays(today, 1) : null;

  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {ROUTES.map((route) => (
        <li key={`${route.origin}-${route.destination}`}>
          <Link
            href={date ? tripsHref({ ...route, date }) : "/"}
            className="group flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-3 text-sm font-semibold shadow-card transition-colors hover:border-route"
          >
            {route.origin}
            <Icon name="arrowRight" size={16} className="text-accent" />
            {route.destination}
            <span className="ml-auto font-mono text-xs font-normal text-muted">yarın</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
