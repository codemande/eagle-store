import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import AuthContext from "../context/AuthContext";
import VerifyEmail from "./VerifyEmail";

const get = vi.fn();
const post = vi.fn();
vi.mock("../services/apiClient", () => ({
  default: { get: (...args) => get(...args), post: (...args) => post(...args) },
}));

const TOKEN = "a".repeat(40);
let tokenCount = 0;
const freshToken = () => `${(tokenCount += 1).toString(16).padStart(8, "0")}${"b".repeat(32)}`;

const renderPage = (token, user = null) => {
  const auth = { user, loading: false, setUser: vi.fn() };
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[`/verify-email/${token}`]}>
        <Routes>
          <Route path="/verify-email/:token" element={<VerifyEmail />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
  return auth;
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Verify email page", () => {
  it("verifies the link with one API call and says so", async () => {
    get.mockResolvedValue({ data: { data: { isEmailVerified: true } } });
    const token = freshToken();
    const auth = renderPage(token);

    expect(await screen.findByRole("heading", { level: 1, name: "Email verified" })).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith(`/api/v1/auth/verify-email/${token}`);
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(auth.setUser).toHaveBeenCalled();
  });

  it("explains a used or expired link to a visitor and offers to log in", async () => {
    get.mockRejectedValue({ response: { status: 400, data: { message: "Token is invalid or expired" } } });
    renderPage(freshToken());

    expect(await screen.findByRole("heading", { level: 1, name: /can’t be used/ })).toBeInTheDocument();
    expect(screen.getByText("Token is invalid or expired")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in to get a new link" })).toHaveAttribute("href", "/login");
  });

  it("lets a logged-in shopper ask for a new link", async () => {
    get.mockRejectedValue({ response: { status: 400, data: { message: "Token is invalid or expired" } } });
    post.mockResolvedValue({ data: { message: "We've sent a new verification link to your email." } });
    const user = userEvent.setup();
    renderPage(freshToken(), { fullname: "Jo", isEmailVerified: false });

    await user.click(await screen.findByRole("button", { name: "Send me a new link" }));
    expect(post).toHaveBeenCalledWith("/api/v1/auth/resend-email-verification", {});
    expect(await screen.findByText(/sent a new verification link/)).toBeInTheDocument();
  });

  it("rejects a malformed link without calling the server", () => {
    renderPage("not-a-token");
    expect(screen.getByText(/incomplete or wrong/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it("reuses one request when the page runs its effect twice", async () => {
    get.mockResolvedValue({ data: {} });
    const { verifyEmail } = await import("../services/emailVerificationService");
    await Promise.all([verifyEmail(TOKEN), verifyEmail(TOKEN)]);
    expect(get).toHaveBeenCalledTimes(1);
  });
});
