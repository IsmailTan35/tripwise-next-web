"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui";
import { cn } from "@/lib/cn";

const TABS: ReadonlyArray<{ href: string; label: string; icon: IconName }> = [
  { href: "/admin", label: "Seferler", icon: "bus" },
  { href: "/admin/occupancy", label: "Doluluk raporu", icon: "chart" },
  { href: "/admin/reservations", label: "Rezervasyonlar", icon: "ticket" },
  { href: "/admin/buses", label: "Otobüsler", icon: "steering" },
  { href: "/admin/routes", label: "Güzergâhlar", icon: "swap" },
];

/** Tabs of the admin section; the access rule is inherited from the "/admin" entry in lib/nav.ts. */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Yönetim bölümleri" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex min-w-max gap-1 border-b border-line">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors",
                  active
                    ? "border-accent text-fg"
                    : "border-transparent text-muted hover:text-fg",
                )}
              >
                <Icon name={tab.icon} size={15} />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
