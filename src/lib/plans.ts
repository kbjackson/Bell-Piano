/**
 * PLACEHOLDER pricing from the planning document. Prices are illustrative and
 * NOT confirmed. Stripe price IDs are supplied via environment variables.
 */
import type { PlanCode } from "@prisma/client";

export const PLANS: Record<PlanCode, { name: string; monthly: number; seats: number; features: string[]; stripePriceEnv: string }> = {
  INDIVIDUAL: { name: "Individual Student", monthly: 9.99, seats: 1, features: ["Digital playbooks", "Practice recordings", "Progress tracking"], stripePriceEnv: "STRIPE_PRICE_INDIVIDUAL" },
  FAMILY: { name: "Family", monthly: 19.99, seats: 4, features: ["Up to 4 students", "Individual profiles", "Parent dashboard"], stripePriceEnv: "STRIPE_PRICE_FAMILY" },
  TEACHER: { name: "Independent Teacher", monthly: 39.99, seats: 15, features: ["Up to 15 students", "Teacher dashboard", "Assignments and reviews"], stripePriceEnv: "STRIPE_PRICE_TEACHER" },
  STUDIO: { name: "Music Studio", monthly: 99.99, seats: 50, features: ["Up to 50 students", "Multiple teachers", "Studio administration"], stripePriceEnv: "STRIPE_PRICE_STUDIO" },
  SCHOOL: { name: "Music School", monthly: 0, seats: 500, features: ["Custom seat count", "Institution reporting", "Priority support"], stripePriceEnv: "STRIPE_PRICE_SCHOOL" },
};

export const TRIAL_DAYS = 14;
