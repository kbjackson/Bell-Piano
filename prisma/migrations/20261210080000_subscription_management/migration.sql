-- Subscription management: admin-managed plan tiers, comps, cancellations,
-- refunds and self-service plan changes. Existing subscriptions are moved
-- from the PlanCode enum onto PlanTier rows with the same codes.

-- CreateTable
CREATE TABLE "PlanTier" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "kind" "TenantKind" NOT NULL,
    "rank" INTEGER NOT NULL DEFAULT 0,
    "monthlyPriceCents" INTEGER NOT NULL,
    "annualPriceCents" INTEGER,
    "seats" INTEGER NOT NULL,
    "storageLimitMb" INTEGER NOT NULL DEFAULT 2048,
    "features" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "selfServe" BOOLEAN NOT NULL DEFAULT true,
    "showOnPricing" BOOLEAN NOT NULL DEFAULT true,
    "stripeProductId" TEXT,
    "stripeMonthlyPriceId" TEXT,
    "stripeAnnualPriceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanTier_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlanTier_code_key" ON "PlanTier"("code");

-- PLACEHOLDER pricing (see docs/PLACEHOLDERS.md). Admins change it at /admin/plans.
INSERT INTO "PlanTier" ("id", "code", "name", "kind", "rank", "monthlyPriceCents", "annualPriceCents", "seats", "storageLimitMb", "features", "selfServe", "showOnPricing", "updatedAt") VALUES
  ('tier_individual', 'INDIVIDUAL', 'Individual Student', 'INDIVIDUAL', 10, 999,   9990,  1,   1024,  ARRAY['Digital playbooks', 'Practice recordings', 'Progress tracking'], true,  true,  CURRENT_TIMESTAMP),
  ('tier_family',     'FAMILY',     'Family',             'FAMILY',     20, 1999,  19990, 4,   2048,  ARRAY['Up to 4 students', 'Individual profiles', 'Parent dashboard'], true,  true,  CURRENT_TIMESTAMP),
  ('tier_teacher',    'TEACHER',    'Independent Teacher','TEACHER',    30, 3999,  39990, 15,  5120,  ARRAY['Up to 15 students', 'Teacher dashboard', 'Assignments and reviews'], true,  true,  CURRENT_TIMESTAMP),
  ('tier_studio',     'STUDIO',     'Music Studio',       'STUDIO',     40, 9999,  99990, 50,  20480, ARRAY['Up to 50 students', 'Multiple teachers', 'Studio administration'], true,  true,  CURRENT_TIMESTAMP),
  ('tier_school',     'SCHOOL',     'Music School',       'SCHOOL',     50, 0,     NULL,  500, 102400, ARRAY['Custom seat count', 'Institution reporting', 'Priority support'], false, false, CURRENT_TIMESTAMP);

-- AlterTable: add new columns, backfill tierId from the old enum, then drop it.
ALTER TABLE "Subscription"
ADD COLUMN     "tierId" TEXT,
ADD COLUMN     "priceCents" INTEGER,
ADD COLUMN     "currentPeriodStart" TIMESTAMP(3),
ADD COLUMN     "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "canceledAt" TIMESTAMP(3),
ADD COLUMN     "compedAt" TIMESTAMP(3),
ADD COLUMN     "compEndsAt" TIMESTAMP(3),
ADD COLUMN     "compNote" TEXT;

UPDATE "Subscription" s SET "tierId" = t."id", "priceCents" = CASE WHEN s."annual" THEN t."annualPriceCents" ELSE t."monthlyPriceCents" END
FROM "PlanTier" t WHERE t."code" = s."plan"::text;

ALTER TABLE "Subscription" ALTER COLUMN "tierId" SET NOT NULL;
ALTER TABLE "Subscription" DROP COLUMN "plan";
DROP TYPE "PlanCode";

ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_tierId_fkey" FOREIGN KEY ("tierId") REFERENCES "PlanTier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "SubscriptionEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "type" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "amountCents" INTEGER,
    "externalId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubscriptionEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SubscriptionEvent_subscriptionId_createdAt_idx" ON "SubscriptionEvent"("subscriptionId", "createdAt");
ALTER TABLE "SubscriptionEvent" ADD CONSTRAINT "SubscriptionEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SubscriptionEvent" ADD CONSTRAINT "SubscriptionEvent_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SubscriptionEvent" ADD CONSTRAINT "SubscriptionEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
