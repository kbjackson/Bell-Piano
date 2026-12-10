import { HttpError } from "../errors";

/** A message that is safe to show the person who clicked the button. */
export function billingErrorMessage(e: unknown): string {
  if (e instanceof HttpError) return e.message;
  if (e && typeof e === "object" && "type" in e && typeof (e as { type: unknown }).type === "string" && String((e as { type: string }).type).startsWith("Stripe")) {
    const msg = (e as { message?: string }).message;
    return `Stripe: ${msg ?? "request failed"}`;
  }
  console.error(e);
  return "Something went wrong. Check the billing history before trying again.";
}
