import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/AdminNav";

/**
 * Shared frame of the admin section. Access (CompanyAdmin, Admin) is guarded by the
 * "/admin" entry in lib/nav.ts; this layout is never rendered for a user without the role.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 md:py-10">
      <header>
        <p className="mb-1 font-mono text-xs tracking-widest text-route uppercase">Yönetim</p>
        <h1 className="font-display text-2xl font-bold tracking-tight">Firma yönetimi</h1>
      </header>
      <AdminNav />
      {children}
    </div>
  );
}
