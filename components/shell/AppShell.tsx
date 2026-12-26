"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Dialog, Icon, IconButton, ToastProvider } from "@/components/ui";
import { AuthProvider, useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { isNavItemActive, visibleNavItems } from "@/lib/nav";
import { ApiStatusBanner } from "./ApiStatusBanner";
import { RouteGuard } from "./RouteGuard";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} className="flex items-center gap-2 rounded-sm">
      <span className="flex size-8 items-center justify-center rounded-md bg-accent text-accent-fg">
        <Icon name="bus" size={18} />
      </span>
      <span className="font-display text-lg font-bold tracking-tight">TripWise</span>
    </Link>
  );
}

/** lib/nav.ts içindeki öğelerden kullanıcıya açık olanları listeler. */
function NavLinks({
  orientation,
  onNavigate,
}: {
  orientation: "horizontal" | "vertical";
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const vertical = orientation === "vertical";

  return (
    <ul className={cn("flex gap-1", vertical && "flex-col")}>
      {visibleNavItems(user).map((item) => {
        const active = isNavItemActive(item, pathname);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 text-sm font-semibold transition-colors",
                vertical ? "h-11" : "h-9",
                active ? "bg-fg text-bg" : "text-muted hover:bg-raised hover:text-fg",
              )}
            >
              {item.icon && <Icon name={item.icon} size={16} />}
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Uygulama kabuğu: üst gezinme (dar ekranda açılır menü), oturum menüsü, tema
 * seçimi, API durumu şeridi, bildirimler ve rota koruması. app/layout.tsx
 * içinde bir kez kullanılır; sayfalar yalnızca kendi içeriklerini döndürür.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <ToastProvider>
      <AuthProvider>
        <div className="flex min-h-dvh flex-col">
          <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
            <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4">
              <IconButton
                icon="menu"
                label="Gezinme menüsünü aç"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(true)}
                className="-ml-2 md:hidden"
              />
              <Brand />
              <nav aria-label="Ana gezinme" className="ml-4 hidden md:block">
                <NavLinks orientation="horizontal" />
              </nav>
              <div className="ml-auto flex items-center gap-1">
                <ThemeToggle />
                <div className="hidden md:block">
                  <UserMenu />
                </div>
              </div>
            </div>
          </header>

          <Dialog
            open={menuOpen}
            onClose={closeMenu}
            title="Gezinme menüsü"
            placement="left"
            hideHeader
          >
            <div className="flex h-full flex-col gap-4 p-4">
              <div className="flex items-center justify-between">
                <Brand onClick={closeMenu} />
                <IconButton icon="close" label="Menüyü kapat" onClick={closeMenu} />
              </div>
              <nav aria-label="Ana gezinme" className="flex-1">
                <NavLinks orientation="vertical" onNavigate={closeMenu} />
              </nav>
              <div className="border-t border-line pt-4">
                <UserMenu layout="stacked" onNavigate={closeMenu} />
              </div>
            </div>
          </Dialog>

          <ApiStatusBanner />
          <main className="flex min-h-0 flex-1 flex-col">
            <RouteGuard>{children}</RouteGuard>
          </main>
          <footer className="border-t border-line px-4 py-4 text-center text-xs text-muted">
            TripWise — kurgusal firmalar ve seferlerle hazırlanmış bir gösterim projesidir.
          </footer>
        </div>
      </AuthProvider>
    </ToastProvider>
  );
}
