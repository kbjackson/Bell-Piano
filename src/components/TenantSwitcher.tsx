"use client";
import { useRouter } from "next/navigation";

export function TenantSwitcher({ tenants, current }: { tenants: { id: string; name: string }[]; current: string }) {
  const router = useRouter();
  return (
    <select
      aria-label="Switch studio"
      className="input w-auto py-1.5"
      value={current}
      onChange={async (e) => {
        await fetch("/api/tenant/switch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tenantId: e.target.value }) });
        router.refresh();
      }}
    >
      {tenants.map((t) => (
        <option key={t.id} value={t.id}>{t.name}</option>
      ))}
    </select>
  );
}
