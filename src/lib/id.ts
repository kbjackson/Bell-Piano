import { randomBytes } from "crypto";
/** Collision-resistant, URL-safe id (not guessable). */
export function createId() {
  return "r" + randomBytes(12).toString("hex");
}
