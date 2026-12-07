import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AuthContext from "../../context/AuthContext";
import ProfileDetailsForm from "./ProfileDetailsForm";
import ChangePasswordForm from "./ChangePasswordForm";
import { initialsOf, memberSince } from "./profileFormat";

const updateProfile = vi.fn();
const changePassword = vi.fn();
vi.mock("../../services/profileService", () => ({
  updateProfile: (...args) => updateProfile(...args),
  changePassword: (...args) => changePassword(...args),
}));

const USER = {
  _id: "u1",
  fullname: "Ada Lovelace",
  email: "ada@example.com",
  phone: "+447700900123",
  shippingAddress: "",
  createdAt: "2026-01-15T10:00:00Z",
};

let auth;
const renderWith = (ui) =>
  render(<AuthContext.Provider value={auth}>{ui}</AuthContext.Provider>);

beforeEach(() => {
  vi.clearAllMocks();
  auth = { user: USER, setUser: vi.fn(), showNotice: vi.fn() };
});

describe("Personal details form", () => {
  it("is prefilled, and email is read-only", () => {
    renderWith(<ProfileDetailsForm />);
    expect(screen.getByLabelText("Full name")).toHaveValue("Ada Lovelace");
    expect(screen.getByLabelText("Phone number")).toHaveValue("+447700900123");
    const email = screen.getByLabelText("Email address");
    expect(email).toHaveValue("ada@example.com");
    expect(email).toHaveAttribute("readonly");
  });

  it("shows errors next to fields and doesn't call the server", async () => {
    const user = userEvent.setup();
    renderWith(<ProfileDetailsForm />);
    await user.clear(screen.getByLabelText("Full name"));
    await user.type(screen.getByLabelText("Default shipping address"), "short");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    const name = screen.getByLabelText("Full name");
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription(/enter your full name/i);
    expect(name).toHaveFocus();
    expect(screen.getByLabelText("Default shipping address")).toHaveAccessibleDescription(/full address/i);
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it("saves, updates the signed-in user and shows a toast", async () => {
    const saved = { ...USER, shippingAddress: "7 Palm Avenue, Ikeja, Lagos" };
    updateProfile.mockResolvedValue({ user: saved, addressSaved: true, message: "ok" });
    const user = userEvent.setup();
    renderWith(<ProfileDetailsForm />);
    await user.type(screen.getByLabelText("Default shipping address"), "  7 Palm Avenue, Ikeja, Lagos ");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(updateProfile).toHaveBeenCalledWith({
      fullname: "Ada Lovelace",
      phone: "+447700900123",
      address: "7 Palm Avenue, Ikeja, Lagos",
    });
    expect(auth.setUser).toHaveBeenCalledWith(saved);
    expect(auth.showNotice).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ type: "success", title: "Profile saved" }));
  });

  it("shows a server field error on the right field", async () => {
    const err = Object.assign(new Error("That phone number is already used by another account"), {
      status: 409,
      fields: { phone: "That phone number is already used by another account" },
    });
    updateProfile.mockRejectedValue(err);
    const user = userEvent.setup();
    renderWith(<ProfileDetailsForm />);
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/already used by another account/)).toBeInTheDocument();
    expect(screen.getByLabelText("Phone number")).toHaveAttribute("aria-invalid", "true");
  });

  it("warns when the address couldn't be saved yet", async () => {
    updateProfile.mockResolvedValue({ user: USER, addressSaved: false, message: "Name and phone saved." });
    const user = userEvent.setup();
    renderWith(<ProfileDetailsForm />);
    await user.type(screen.getByLabelText("Default shipping address"), "7 Palm Avenue, Ikeja, Lagos");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(auth.showNotice).toHaveBeenCalledWith("Name and phone saved.", expect.objectContaining({ type: "warning" }));
  });
});

describe("Change password form", () => {
  it("checks the new password before calling the server", async () => {
    const user = userEvent.setup();
    renderWith(<ChangePasswordForm />);
    await user.type(screen.getByLabelText("Current password"), "old-password-1");
    await user.type(screen.getByLabelText("New password"), "brand-new-pass-2");
    await user.type(screen.getByLabelText("Confirm new password"), "something-else");
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(screen.getByLabelText("Confirm new password")).toHaveAccessibleDescription(/don't match/i);
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("shows a strength hint while typing", async () => {
    const user = userEvent.setup();
    renderWith(<ChangePasswordForm />);
    await user.type(screen.getByLabelText("New password"), "Sunflower-Garden-42");
    expect(screen.getByText(/password strength/i)).toHaveTextContent("Strong");
  });

  it("changes the password, clears the form and shows a toast", async () => {
    changePassword.mockResolvedValue("Password changed. You're still signed in here.");
    const user = userEvent.setup();
    renderWith(<ChangePasswordForm />);
    await user.type(screen.getByLabelText("Current password"), "old-password-1");
    await user.type(screen.getByLabelText("New password"), "brand-new-pass-2");
    await user.type(screen.getByLabelText("Confirm new password"), "brand-new-pass-2");
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(changePassword).toHaveBeenCalledWith("old-password-1", "brand-new-pass-2");
    expect(auth.showNotice).toHaveBeenCalledWith(expect.stringMatching(/still signed in/), expect.objectContaining({ type: "success" }));
    expect(screen.getByLabelText("Current password")).toHaveValue("");
  });

  it("puts a wrong current password error on that field", async () => {
    changePassword.mockRejectedValue(Object.assign(new Error("Your current password is not correct"), {
      status: 400,
      fields: { oldPassword: "Your current password is not correct" },
    }));
    const user = userEvent.setup();
    renderWith(<ChangePasswordForm />);
    await user.type(screen.getByLabelText("Current password"), "wrong-password");
    await user.type(screen.getByLabelText("New password"), "brand-new-pass-2");
    await user.type(screen.getByLabelText("Confirm new password"), "brand-new-pass-2");
    await user.click(screen.getByRole("button", { name: "Update password" }));

    const current = await screen.findByLabelText("Current password");
    expect(current).toHaveAccessibleDescription(/not correct/);
    expect(current).toHaveFocus();
  });

  it("the demo admin's refusal is left to the read-only toast", async () => {
    changePassword.mockRejectedValue(Object.assign(new Error("Demo mode is read-only"), { status: 403, code: "DEMO_READ_ONLY", fields: {} }));
    const user = userEvent.setup();
    renderWith(<ChangePasswordForm />);
    await user.type(screen.getByLabelText("Current password"), "x");
    await user.type(screen.getByLabelText("New password"), "brand-new-pass-2");
    await user.type(screen.getByLabelText("Confirm new password"), "brand-new-pass-2");
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("profile helpers", () => {
  it("makes initials and a member-since month", () => {
    expect(initialsOf("ada king lovelace")).toBe("AK");
    expect(initialsOf("")).toBe("?");
    expect(memberSince("2026-01-15T10:00:00Z")).toMatch(/2026/);
    expect(memberSince("not a date")).toBe("");
  });
});
