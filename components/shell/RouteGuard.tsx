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
 * Rota koruması: geçerli yolun lib/nav.ts'teki erişim kuralına bakar.
 *  - giriş gerekiyorsa /login?next=<geldiği yol> adresine yönlendirir,
 *  - rol yetmiyorsa "yetkiniz yok" durumu gösterir (yönlendirmez; kullanıcı nedenini görsün),
 *  - giriş yapmış kullanıcıyı giriş/kayıt sayfalarından uzaklaştırır.
 *
 * Koruma istemci tarafındadır, çünkü belirteçler tarayıcıda durur (bkz.
 * README). Bu yalnızca arayüz kolaylığıdır; asıl yetki denetimi API'dedir.
 */
export function RouteGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, user, signedOut } = useAuth();

  const route = findRoute(pathname);
  const decision = status === "loading" ? null : decideAccess(route?.access ?? "public", user);

  useEffect(() => {
    if (decision === "login" && signedOut) {
      // Korumalı sayfadayken çıkış yapıldı: giriş istemek yerine ana sayfaya dön.
      router.replace("/");
    } else if (decision === "login") {
      const next = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    } else if (decision === "home") {
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(safeNextPath(next));
    }
  }, [decision, signedOut, router]);

  // Herkese açık sayfalar oturum geri yüklenirken de hemen çizilir.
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

  // Oturum geri yükleniyor ya da yönlendirme sürüyor.
  return <GuardSkeleton />;
}
