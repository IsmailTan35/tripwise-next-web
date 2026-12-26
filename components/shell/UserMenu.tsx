"use client";

import { Button, ButtonLink, Icon, Skeleton, useToast } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";

const ROLE_LABELS = {
  Passenger: "Yolcu",
  CompanyAdmin: "Firma yetkilisi",
  Admin: "Yönetici",
} as const;

/** Depending on the session state: login/register links or the user name and sign-out. */
export function UserMenu({
  layout = "inline",
  onNavigate,
}: {
  /** "inline": top bar; "stacked": drawer menu. */
  layout?: "inline" | "stacked";
  onNavigate?: () => void;
}) {
  const { status, user, logout } = useAuth();
  const toast = useToast();
  const stacked = layout === "stacked";

  if (status === "loading") return <Skeleton className="h-9 w-28" />;

  if (!user) {
    return (
      <div className={cn("flex gap-2", stacked && "flex-col")}>
        <ButtonLink href="/login" variant="ghost" size={stacked ? "md" : "sm"} onClick={onNavigate}>
          Giriş yap
        </ButtonLink>
        <ButtonLink
          href="/register"
          variant="primary"
          size={stacked ? "md" : "sm"}
          onClick={onNavigate}
        >
          Kayıt ol
        </ButtonLink>
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    onNavigate?.();
    // On a protected page, RouteGuard handles the return to the home page.
    toast({ title: "Çıkış yapıldı", tone: "ok" });
  };

  return (
    <div className={cn("flex items-center gap-2", stacked && "flex-col items-stretch")}>
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-route-soft text-route">
          <Icon name="user" size={16} />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold">{user.fullName}</p>
          <p className="truncate text-xs text-muted">
            {user.roles.map((role) => ROLE_LABELS[role] ?? role).join(", ")}
          </p>
        </div>
      </div>
      <Button variant="ghost" size={stacked ? "md" : "sm"} icon="logout" onClick={handleLogout}>
        Çıkış
      </Button>
    </div>
  );
}
