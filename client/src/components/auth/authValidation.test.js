import { describe, it, expect } from "vitest";
import { emailError, newPasswordError, phoneError, fullnameError, passwordStrength, safeRedirect } from "./authValidation";

describe("auth form rules", () => {
  it("checks email addresses", () => {
    expect(emailError("")).toMatch(/enter your email/);
    expect(emailError("ada@")).toMatch(/valid email/);
    expect(emailError("  ada@example.com ")).toBe("");
  });

  it("checks new passwords (8+ characters, at most 72 bytes)", () => {
    expect(newPasswordError("")).toMatch(/choose a password/);
    expect(newPasswordError("short")).toMatch(/at least 8/);
    expect(newPasswordError("a".repeat(73))).toMatch(/at most 72/);
    expect(newPasswordError("good-password")).toBe("");
  });

  it("checks phone numbers like the server does", () => {
    expect(phoneError("")).toMatch(/enter your phone/);
    expect(phoneError("0801 234 5678")).toMatch(/valid number/);
    expect(phoneError("+234 801 234 5678")).toBe("");
  });

  it("checks full names", () => {
    expect(fullnameError(" ")).toMatch(/enter your full name/);
    expect(fullnameError("Al")).toMatch(/at least 3/);
    expect(fullnameError("Ada Lovelace")).toBe("");
  });

  it("scores password strength", () => {
    expect(passwordStrength("short")).toBe(0);
    expect(passwordStrength("password")).toBe(1);
    expect(passwordStrength("Longer-Passw0rd!")).toBe(4);
  });

  it("only redirects to pages on this site after login", () => {
    expect(safeRedirect("/checkout")).toBe("/checkout");
    expect(safeRedirect("//evil.example")).toBe("/");
    expect(safeRedirect("https://evil.example")).toBe("/");
    expect(safeRedirect(undefined, "/shop")).toBe("/shop");
  });
});
