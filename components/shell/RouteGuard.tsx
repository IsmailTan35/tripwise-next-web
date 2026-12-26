"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ButtonLink, EmptyState, Skeleton } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { decideAccess, findRoute, safeNextPath } from "@/lib/nav";

function GuardSkeleton() {
  return (
    <div role="status" aria-label="Yükleniyor" className="mx-auto w-full max-w-5xl px-4 py-8">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="mt-3 h-4 w-80 max-w-full" />
      <Skeleton className="mt-8 h-40 w-full" />
    </div>
  );
}

/**
 * Route guard: checks the access rule of the current path in lib/nav.ts.
 *  - if sign-in is required, redirects to /login?next=<path it came from>,
 *  - if the role is not sufficient, shows a "not authorized" state (no redirect; the user should see why),
 *  - moves a signed-in user away from the login/register pages.
 *
 * The guard is client-side because the tokens live in the browser (see the
 * README). It is only a UI convenience; the real authorization check is in the API.
 */
export function RouteGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, user, signedOut } = useAuth();

  const route = findRoute(pathname);
  const decision = status === "loading" ? null : decideAccess(route?.access ?? "public", user);

  useEffect(() => {
    if (decision === "login" && signedOut) {
      // Signed out while on a protected page: go to the home page instead of asking to sign in.
      router.replace("/");
    } else if (decision === "login") {
      const next = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    } else if (decision === "home") {
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(safeNextPath(next));
    }
  }, [decision, signedOut, router]);

  // Public pages render right away, even while the session is being restored.
  if (!route || route.access === "public") return children;
  if (decision === "allow") return children;

  if (decision === "forbidden") {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        <EmptyState
          icon="lock"
          tone="danger"
          title="Bu sayfa için yetkiniz yok"
          description={`"${route.label}" bölümünü yalnızca yetkili hesaplar görebilir.`}
          action={
            <ButtonLink href="/" variant="secondary">
              Ana sayfaya dön
            </ButtonLink>
          }
        />
      </div>
    );
  }

  // The session is being restored or a redirect is in progress.
  return <GuardSkeleton />;
}
