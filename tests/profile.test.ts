import { describe, it, expect } from "vitest";
import { ageOn, billingProfileSchema, credentialSchema, describeCard, initials, isUnder18, parentalApproval, profileSchema, sniffAvatar } from "@/lib/profile";

describe("profile photo", () => {
  it("identifies JPEG, PNG and WebP by their bytes", () => {
    expect(sniffAvatar(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("image/jpeg");
    expect(sniffAvatar(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))).toBe("image/png");
    expect(sniffAvatar(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]))).toBe("image/webp");
  });
  it("refuses SVG, GIF and other files", () => {
    expect(sniffAvatar(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'))).toBeNull();
    expect(sniffAvatar(Buffer.from("GIF89a......"))).toBeNull();
    expect(sniffAvatar(Buffer.from("%PDF-1.7 ....."))).toBeNull();
    expect(sniffAvatar(Buffer.from([0xff, 0xd8]))).toBeNull();
  });
  it("makes initials", () => {
    expect(initials("Susan Staples Bell")).toBe("SS");
    expect(initials("  ken ")).toBe("K");
    expect(initials("")).toBe("?");
  });
});

describe("age and parental approval", () => {
  const now = new Date("2026-12-15T12:00:00Z");
  it("counts whole years", () => {
    expect(ageOn(new Date("2008-12-15"), now)).toBe(18);
    expect(ageOn(new Date("2008-12-16"), now)).toBe(17);
    expect(ageOn(new Date("2014-01-01"), now)).toBe(12);
  });
  it("treats under-18s and teacher-marked minors as needing approval", () => {
    expect(isUnder18({ dateOfBirth: new Date("2008-12-16"), anyMinorProfile: false }, now)).toBe(true);
    expect(isUnder18({ dateOfBirth: new Date("2008-12-15"), anyMinorProfile: false }, now)).toBe(false);
    expect(isUnder18({ dateOfBirth: null, anyMinorProfile: true }, now)).toBe(true);
    expect(isUnder18({ dateOfBirth: null, anyMinorProfile: false }, now)).toBe(false);
  });
  it("summarises approval", () => {
    const d1 = new Date("2026-12-01"), d2 = new Date("2026-11-01");
    expect(parentalApproval([], null)).toEqual({ status: "no_guardian", approvedAt: null });
    expect(parentalApproval([{ consentGivenAt: null }], null)).toEqual({ status: "pending", approvedAt: null });
    expect(parentalApproval([{ consentGivenAt: d1 }], d2)).toEqual({ status: "approved", approvedAt: d2 });
    expect(parentalApproval([], d1).status).toBe("approved");
  });
});

describe("form validation", () => {
  it("accepts a profile and normalises blanks to null", () => {
    const r = profileSchema.parse({ name: " Ken ", headline: "", bio: "", expertiseLevel: "ADVANCED", dateOfBirth: "2010-05-04" });
    expect(r).toEqual({ name: "Ken", headline: null, bio: null, expertiseLevel: "ADVANCED", dateOfBirth: new Date("2010-05-04T00:00:00Z") });
    expect(profileSchema.parse({ name: "Ken" }).expertiseLevel).toBeNull();
  });
  it("rejects bad profile values", () => {
    expect(profileSchema.safeParse({ name: "" }).success).toBe(false);
    expect(profileSchema.safeParse({ name: "A", expertiseLevel: "GODLIKE" }).success).toBe(false);
    expect(profileSchema.safeParse({ name: "A", dateOfBirth: "2999-01-01" }).success).toBe(false);
    expect(profileSchema.safeParse({ name: "A", dateOfBirth: "2010-13-45" }).success).toBe(false);
  });
  it("validates credentials", () => {
    expect(credentialSchema.parse({ kind: "DEGREE", title: "BM Piano", institution: "Belmont", year: "2018" })).toEqual({ kind: "DEGREE", title: "BM Piano", institution: "Belmont", year: 2018 });
    expect(credentialSchema.parse({ kind: "CERTIFICATION", title: "NCTM", year: "" }).year).toBeNull();
    expect(credentialSchema.safeParse({ kind: "DEGREE", title: "x", year: "18" }).success).toBe(false);
    expect(credentialSchema.safeParse({ kind: "OTHER", title: "x" }).success).toBe(false);
  });
  it("validates billing details without any card fields", () => {
    const r = billingProfileSchema.parse({ billingEmail: "a@b.co", country: "us", cardNumber: "4242424242424242" });
    expect(r.country).toBe("US");
    expect(r).not.toHaveProperty("cardNumber");
    expect(billingProfileSchema.safeParse({ billingEmail: "nope" }).success).toBe(false);
    expect(billingProfileSchema.parse({}).country).toBe("US");
  });
  it("describes a saved card", () => {
    expect(describeCard({ cardBrand: "visa", cardLast4: "4242", cardExpMonth: 3, cardExpYear: 2029 })).toBe("Visa ending in 4242 · expires 03/29");
    expect(describeCard({ cardBrand: null, cardLast4: null, cardExpMonth: null, cardExpYear: null })).toBeNull();
  });
});
