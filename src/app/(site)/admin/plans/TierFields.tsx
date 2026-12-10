import type { PlanTier } from "@prisma/client";

const KINDS = [
  ["INDIVIDUAL", "Individual student"],
  ["FAMILY", "Family"],
  ["TEACHER", "Independent teacher"],
  ["STUDIO", "Music studio"],
  ["SCHOOL", "Music school"],
] as const;

const dollars = (c: number | null | undefined) => (c === null || c === undefined ? "" : (c / 100).toFixed(2));

/** Form fields shared by the create and edit forms. */
export function TierFields({ tier }: { tier?: PlanTier }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label><span className="label">Name</span><input name="name" required minLength={2} maxLength={80} defaultValue={tier?.name} className="input mt-1" placeholder="Independent Teacher Plus" /></label>
      <label>
        <span className="label">Code</span>
        <input name="code" required={!tier} disabled={!!tier} defaultValue={tier?.code} pattern="[A-Za-z0-9_]{2,40}" className="input mt-1 uppercase disabled:opacity-60" placeholder="TEACHER_PLUS" />
        <span className="mt-1 block text-xs text-ink/50 dark:text-gray-500">{tier ? "The code can't be changed." : "Permanent key, e.g. TEACHER_PLUS."}</span>
      </label>
      <label className="sm:col-span-2"><span className="label">Description</span><input name="description" maxLength={500} defaultValue={tier?.description ?? ""} className="input mt-1" /></label>
      <label>
        <span className="label">Account type</span>
        <select name="kind" defaultValue={tier?.kind ?? "INDIVIDUAL"} className="input mt-1">
          {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="mt-1 block text-xs text-ink/50 dark:text-gray-500">Moving to a teacher, studio or school level gives the account owner teaching tools.</span>
      </label>
      <label>
        <span className="label">Rank</span>
        <input name="rank" type="number" min={0} max={1000} required defaultValue={tier?.rank ?? 10} className="input mt-1" />
        <span className="mt-1 block text-xs text-ink/50 dark:text-gray-500">Order from lowest to highest. Decides whether a change is an upgrade or a downgrade.</span>
      </label>
      <label><span className="label">Monthly price (USD)</span><input name="monthlyPrice" inputMode="decimal" required defaultValue={dollars(tier?.monthlyPriceCents ?? 0)} className="input mt-1" /><span className="mt-1 block text-xs text-ink/50 dark:text-gray-500">0 = “Contact us” (no online checkout).</span></label>
      <label><span className="label">Annual price (USD)</span><input name="annualPrice" inputMode="decimal" defaultValue={dollars(tier?.annualPriceCents)} className="input mt-1" placeholder="Leave blank for no annual option" /></label>
      <label><span className="label">Student seats</span><input name="seats" type="number" min={1} required defaultValue={tier?.seats ?? 1} className="input mt-1" /></label>
      <label><span className="label">Recording storage (MB)</span><input name="storageLimitMb" type="number" min={100} required defaultValue={tier?.storageLimitMb ?? 2048} className="input mt-1" /></label>
      <label className="sm:col-span-2"><span className="label">Features (one per line)</span><textarea name="features" rows={4} defaultValue={tier?.features.join("\n")} className="input mt-1" /></label>
      <fieldset className="space-y-2 text-sm sm:col-span-2">
        <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={tier?.isActive ?? true} /> Offered (new sign-ups and plan changes can choose it)</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="selfServe" defaultChecked={tier?.selfServe ?? true} /> Customers can switch to it themselves</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="showOnPricing" defaultChecked={tier?.showOnPricing ?? true} /> Show on the public pricing section</label>
      </fieldset>
    </div>
  );
}
