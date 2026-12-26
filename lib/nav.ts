import type { IconName } from "@/components/ui/Icon";
import type { Role, User } from "@/lib/api";

/**
 * The application's route table: the top navigation and the route guard read from here.
 *
 * ADDING A NEW PAGE:
 *   1. Add an entry to the ROUTES array below.
 *   2. Create `app/<path>/page.tsx` (and, if needed, the `components/<area>/`
 *      folder).
 * The shell handles the rest; no other file needs to be touched. Do not reorder
 * or reformat the other entries (so parallel sessions do not conflict).
 *
 * A sub-path inherits the rule of the entry above it: the "/admin" entry
 * also guards "/admin/trips/42". If a sub-path needs a different rule, give it
 * its own entry; the longest matching entry wins.
 */

export type RouteAccess =
  /** Visible to everyone. */
  | "public"
  /** Signed-out users only (login, register); a signed-in user is sent back to the home page. */
  | "guest"
  /** Requires sign-in; otherwise redirects to /login?next=... */
  | "auth"
  /** Requires sign-in and one of the listed roles. */
  | Role[];

export type RouteDef = {
  href: string;
  /** Navigation label. */
  label: string;
  access: RouteAccess;
  /** If set, the route appears in the top navigation. */
  icon?: IconName;
  /** false: not shown in the navigation (guard rule only). */
  nav?: boolean;
  /** The navigation item also shows as active on these paths (e.g. search results). */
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

/** The most specific (longest) route definition matching the path; null if not in the table (treated as public). */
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

/** Where a user (null if none) stands against an access rule. */
export function decideAccess(access: RouteAccess, user: User | null): AccessDecision {
  if (access === "public") return "allow";
  if (access === "guest") return user ? "home" : "allow";
  if (!user) return "login";
  if (access === "auth") return "allow";
  return access.some((role) => user.roles.includes(role)) ? "allow" : "forbidden";
}

/** The items shown to this user in the top navigation. */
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
 * The address to return to after sign-in. Only in-app paths are accepted;
 * "//evil.example" or a full URL falls back to the home page (open redirect protection).
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
  return next;
}
