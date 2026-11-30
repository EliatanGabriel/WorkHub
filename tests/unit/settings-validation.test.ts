import { describe, expect, it } from "vitest";
import { profileSchema, settingsSchema, systemSchema } from "@/lib/validations/settings";

describe("settings validation", () => {
  it("accepts valid profile values", () => {
    expect(profileSchema.parse({ name: "Eliatan", email: "eliatan@example.com", role: "PO" })).toEqual({ name: "Eliatan", email: "eliatan@example.com", role: "PO" });
  });

  it("allows empty email and role", () => {
    expect(profileSchema.parse({ name: "WorkHub", email: "", role: "" })).toEqual({ name: "WorkHub", email: "", role: "" });
  });

  it("rejects invalid email", () => {
    expect(profileSchema.safeParse({ name: "WorkHub", email: "invalid", role: "" }).success).toBe(false);
  });

  it("rejects unsupported theme and sort", () => {
    expect(settingsSchema.safeParse({
      profile: { name: "WorkHub", email: "", role: "" },
      preferences: { theme: "sepia" },
      system: { defaultTaskSort: "due_asc", weekStartsOn: "sunday" },
    }).success).toBe(false);
    expect(systemSchema.safeParse({ defaultTaskSort: "random", weekStartsOn: "sunday" }).success).toBe(false);
  });
});
