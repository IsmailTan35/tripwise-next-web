import type { IconName } from "@/components/ui/Icon";
import type { Role, User } from "@/lib/api";

/**
 * Uygulamanın rota tablosu: üst gezinme ve rota koruması buradan okur.
 *
 * YENİ SAYFA EKLEMEK:
 *   1. Aşağıdaki ROUTES dizisine bir satır ekleyin.
 *   2. `app/<yol>/page.tsx` dosyasını (ve gerekiyorsa `components/<alan>/`
 *      klasörünü) oluşturun.
 * Kabuk gerisini halleder; başka dosyaya dokunmak gerekmez. Başka satırları
 * yeniden sıralamayın ya da biçimlendirmeyin (paralel oturumlar çakışmasın).
 *
 * Bir alt yol üstündeki satırın kuralını devralır: "/admin" satırı
 * "/admin/trips/42" yolunu da korur. Alt yola farklı kural gerekirse ona
 * ayrı bir satır yazın; en uzun eşleşen satır geçerlidir.
 */

export type RouteAccess =
  /** Herkes görebilir. */
  | "public"
  /** Yalnızca giriş yapmamış kullanıcı (giriş, kayıt); giriş yapmışsa ana sayfaya döner. */
  | "guest"
  /** Giriş gerekir; yoksa /login?next=... adresine yönlendirilir. */
  | "auth"
  /** Giriş ve listedeki rollerden biri gerekir. */
  | Role[];

export type RouteDef = {
  href: string;
  /** Gezinme etiketi. */
  label: string;
  access: RouteAccess;
  /** Verilirse üst gezinmede görünür. */
  icon?: IconName;
  /** false: gezinmede gösterilmez (yalnızca koruma kuralı). */
  nav?: boolean;
  /** Bu yollardayken de gezinme öğesi etkin görünür (ör. arama sonuçları). */
  activeOn?: string[];
};

export const ROUTES: RouteDef[] = [
  { href: "/", label: "Sefer ara", access: "public", icon: "search", activeOn: ["/trips"] },
  { href: "/trips", label: "Seferler", access: "public", nav: false },
  { href: "/checkout", label: "Rezervasyon", access: "auth", nav: false },
  { href: "/tickets", label: "Biletlerim", access: "auth", icon: "ticket" },
  { href: "/assistant", label: "Asistan", access: "auth", icon: "sparkle" },
  { href: "/admin", label: "Yönetim", access: ["CompanyAdmin", "Admin"], icon: "sliders" },
  { href: "/login", label: "Giriş", access: "guest", nav: false },
  { href: "/register", label: "Kayıt", access: "guest", nav: false },
];

function matches(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Yola uyan en özgül (en uzun) rota tanımı; tabloda yoksa null (herkese açık sayılır). */
export function findRoute(pathname: string): RouteDef | null {
  let best: RouteDef | null = null;
  for (const route of ROUTES) {
    if (matches(route.href, pathname) && (!best || route.href.length > best.href.length)) {
      best = route;
    }
  }
  return best;
}

export type AccessDecision = "allow" | "login" | "forbidden" | "home";

/** Bir kullanıcının (yoksa null) bir erişim kuralı karşısındaki durumu. */
export function decideAccess(access: RouteAccess, user: User | null): AccessDecision {
  if (access === "public") return "allow";
  if (access === "guest") return user ? "home" : "allow";
  if (!user) return "login";
  if (access === "auth") return "allow";
  return access.some((role) => user.roles.includes(role)) ? "allow" : "forbidden";
}

/** Üst gezinmede bu kullanıcıya gösterilecek öğeler. */
export function visibleNavItems(user: User | null): RouteDef[] {
  return ROUTES.filter(
    (route) => route.nav !== false && route.icon && decideAccess(route.access, user) === "allow",
  );
}

export function isNavItemActive(route: RouteDef, pathname: string): boolean {
  return (
    matches(route.href, pathname) || !!route.activeOn?.some((href) => matches(href, pathname))
  );
}

/**
 * Giriş sonrası dönülecek adres. Yalnızca uygulama içi yollar kabul edilir;
 * "//evil.example" ya da tam URL verilirse ana sayfaya düşer (açık yönlendirme önlemi).
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
  return next;
}
