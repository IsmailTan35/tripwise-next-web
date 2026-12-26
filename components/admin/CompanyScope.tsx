"use client";

import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { listAdminCompanies, type AdminCompany } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiQuery } from "@/lib/hooks/useApiQuery";

export type CompanyScope = {
  /** Admin tüm firmaları görür ve süzebilir; firma yöneticisi kendi firmasına sabittir. */
  isAdmin: boolean;
  /** Admin'in seçtiği firma; boşsa tüm firmalar. Firma yöneticisinde her zaman undefined (kapsamı API uygular). */
  companyId: string | undefined;
  setCompanyId: (id: string | undefined) => void;
  companies: AdminCompany[] | undefined;
  /** Başlıkta gösterilecek kapsam adı. */
  label: string;
};

/**
 * Yönetim ekranlarının firma kapsamı. Firma yöneticisinin kapsamını API
 * belirteçteki firma kimliğinden uygular; arayüz yalnızca Admin'e firma süzgeci sunar.
 */
export function useCompanyScope(): CompanyScope {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("Admin");
  const [companyId, setCompanyId] = useState<string | undefined>(undefined);
  // Firma yöneticisi için liste yalnızca kendi firmasını döndürür; ad başlıkta kullanılır.
  const companies = useApiQuery("admin-companies", (signal) =>
    listAdminCompanies({ pageSize: 100 }, signal),
  ).data?.items;

  const label = isAdmin
    ? (companies?.find((company) => company.id === companyId)?.name ?? "Tüm firmalar")
    : (companies?.[0]?.name ?? "Firmanız");

  return { isAdmin, companyId: isAdmin ? companyId : undefined, setCompanyId, companies, label };
}

/** Yalnızca Admin'e görünen firma süzgeci. */
export function CompanySelect({ scope, className }: { scope: CompanyScope; className?: string }) {
  if (!scope.isAdmin) return null;
  return (
    <Field label="Firma" className={className}>
      <Select
        value={scope.companyId ?? ""}
        disabled={!scope.companies}
        onChange={(e) => scope.setCompanyId(e.target.value || undefined)}
      >
        <option value="">Tüm firmalar</option>
        {scope.companies?.map((company) => (
          <option key={company.id} value={company.id}>
            {company.name}
          </option>
        ))}
      </Select>
    </Field>
  );
}
