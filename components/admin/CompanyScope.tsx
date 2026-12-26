"use client";

import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { listAdminCompanies, type AdminCompany } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiQuery } from "@/lib/hooks/useApiQuery";

export type CompanyScope = {
  /** Admin sees all companies and can filter; a company admin is pinned to their own company. */
  isAdmin: boolean;
  /** The company Admin selected; all companies if empty. Always undefined for a company admin (the API enforces the scope). */
  companyId: string | undefined;
  setCompanyId: (id: string | undefined) => void;
  companies: AdminCompany[] | undefined;
  /** Scope name to show in the heading. */
  label: string;
};

/**
 * Company scope of the admin screens. The API enforces a company admin's scope from
 * the company id in the token; the UI offers a company filter to Admin only.
 */
export function useCompanyScope(): CompanyScope {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("Admin");
  const [companyId, setCompanyId] = useState<string | undefined>(undefined);
  // For a company admin the list returns only their own company; the name is used in the heading.
  const companies = useApiQuery("admin-companies", (signal) =>
    listAdminCompanies({ pageSize: 100 }, signal),
  ).data?.items;

  const label = isAdmin
    ? (companies?.find((company) => company.id === companyId)?.name ?? "Tüm firmalar")
    : (companies?.[0]?.name ?? "Firmanız");

  return { isAdmin, companyId: isAdmin ? companyId : undefined, setCompanyId, companies, label };
}

/** Company filter visible to Admin only. */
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
