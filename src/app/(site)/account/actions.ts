"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/context";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { HttpError } from "@/lib/errors";
import { createInvitation } from "@/lib/invitations";
import { billingProfileSchema, credentialSchema, MAX_CREDENTIALS, profileSchema } from "@/lib/profile";
import { canManageBilling, currentSubscription } from "@/lib/billing/subscriptions";
import { getStripe } from "@/lib/billing/stripe";

const back = (path: string, key: "ok" | "error", msg: string): never => redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
const form = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string"));

export async function updateProfile(fd: FormData) {
  const ctx = await requireContext();
  const parsed = profileSchema.safeParse(form(fd));
  if (!parsed.success) back("/account", "error", parsed.error.issues[0]?.message ?? "Please check the form.");
  const data = parsed.data!;
  await db.user.update({ where: { id: ctx.user.id }, data });
  await audit({ action: "profile.update", actorUserId: ctx.user.id, metadata: { expertiseLevel: data.expertiseLevel, dobSet: !!data.dateOfBirth } });
  revalidatePath("/", "layout");
  back("/account", "ok", "Your profile has been saved.");
}

export async function addCredential(fd: FormData) {
  const ctx = await requireContext();
  const parsed = credentialSchema.safeParse(form(fd));
  if (!parsed.success) back("/account", "error", parsed.error.issues[0]?.message ?? "Please check the form.");
  const count = await db.userCredential.count({ where: { userId: ctx.user.id } });
  if (count >= MAX_CREDENTIALS) back("/account", "error", `You can list up to ${MAX_CREDENTIALS} credentials.`);
  await db.userCredential.create({ data: { ...parsed.data!, userId: ctx.user.id, sortOrder: count } });
  await audit({ action: "profile.credential_add", actorUserId: ctx.user.id, metadata: { kind: parsed.data!.kind } });
  back("/account", "ok", "Added.");
}

export async function removeCredential(fd: FormData) {
  const ctx = await requireContext();
  const id = z.string().parse(fd.get("id"));
  // deleteMany scoped to the user, so nobody can delete someone else's credential
  await db.userCredential.deleteMany({ where: { id, userId: ctx.user.id } });
  await audit({ action: "profile.credential_remove", actorUserId: ctx.user.id, targetId: id });
  back("/account", "ok", "Removed.");
}

/** A student under 18 invites their own parent or guardian to approve their account. */
export async function inviteMyGuardian(fd: FormData) {
  const ctx = await requireContext();
  if (!ctx.studentProfileId) back("/account", "error", "Only student accounts can invite a parent or guardian.");
  if (!rateLimit(`guardian-invite:${ctx.user.id}`, 5, 60 * 60 * 1000)) back("/account", "error", "Too many invitations. Try again later.");
  const parsed = z.object({ email: z.email("Enter your parent or guardian's email."), name: z.string().trim().max(80).optional() }).safeParse(form(fd));
  if (!parsed.success) back("/account", "error", parsed.error.issues[0]?.message ?? "Please check the form.");
  try {
    const { emailed } = await createInvitation(ctx, { email: parsed.data!.email, name: parsed.data!.name, role: "GUARDIAN", studentProfileId: ctx.studentProfileId! });
    back("/account", "ok", emailed ? "Invitation sent. Your parent or guardian will get an email with a link to approve your account." : "We saved the invitation but couldn't send the email. Please try again later.");
  } catch (e) {
    if (e instanceof HttpError) back("/account", "error", e.message);
    throw e;
  }
}

export async function updateBillingProfile(fd: FormData) {
  const ctx = await requireContext();
  if (!(await canManageBilling(ctx))) back("/account", "error", "Only the account owner can change billing details.");
  const parsed = billingProfileSchema.safeParse(form(fd));
  if (!parsed.success) back("/account/billing", "error", parsed.error.issues[0]?.message ?? "Please check the form.");
  const data = { ...parsed.data!, updatedById: ctx.user.id };
  const profile = await db.billingProfile.upsert({ where: { tenantId: ctx.tenant.id }, create: { tenantId: ctx.tenant.id, ...data }, update: data });

  // When Stripe is connected and this account already has a Stripe customer,
  // keep the customer's name, email and address in step with this form.
  const stripe = getStripe();
  const customerId = profile.stripeCustomerId ?? (await currentSubscription(ctx.tenant.id))?.externalCustomerId ?? null;
  let synced = false;
  if (stripe && customerId) {
    try {
      await stripe.customers.update(customerId, {
        name: data.billingName ?? undefined,
        email: data.billingEmail ?? undefined,
        phone: data.phone ?? undefined,
        address: { line1: data.addressLine1 ?? "", line2: data.addressLine2 ?? "", city: data.city ?? "", state: data.region ?? "", postal_code: data.postalCode ?? "", country: data.country },
      });
      if (!profile.stripeCustomerId) await db.billingProfile.update({ where: { id: profile.id }, data: { stripeCustomerId: customerId } });
      synced = true;
    } catch (e) {
      console.error("stripe customer update failed", e);
    }
  }
  await audit({ action: "billing.profile_update", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, metadata: { synced } });
  back("/account/billing", "ok", "Billing details saved.");
}
