import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import AuthContext from "../context/AuthContext";
import Login from "./Login";
import SignUp from "./SignUp";

vi.mock("../services/demoService", () => ({
  getDemoStatus: vi.fn(() => Promise.resolve(false)),
  startDemoSession: vi.fn(),
}));

const post = vi.fn();
vi.mock("../services/apiClient", () => ({
  default: { post: (...args) => post(...args), get: vi.fn(() => Promise.resolve({ data: {} })) },
}));

const auth = {
  user: null,
  loading: false,
  login: vi.fn(),
  loginAsDemo: vi.fn(),
  showNotice: vi.fn(),
};

const renderAt = (path, page) =>
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={path} element={page} />
          <Route path="/" element={<p>Home page</p>} />
          <Route path="/login" element={<p>Login page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Login page", () => {
  it("has labelled fields that screen readers can find", () => {
    renderAt("/login-test", <Login />);
    expect(screen.getByRole("heading", { level: 1, name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByRole("link", { name: /forgot password/i })).toHaveAttribute("href", "/forgot-password");
  });

  it("shows errors next to the fields and does not call the server when empty", async () => {
    const user = userEvent.setup();
    renderAt("/login-test", <Login />);
    await user.click(screen.getByRole("button", { name: "Log in" }));

    const email = screen.getByLabelText("Email address");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAccessibleDescription(/enter your email/i);
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(/enter your password/i);
    expect(email).toHaveFocus();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it("logs in and goes home", async () => {
    auth.login.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    renderAt("/login-test", <Login />);
    await user.type(screen.getByLabelText("Email address"), " ada@example.com ");
    await user.type(screen.getByLabelText("Password"), "password-123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(auth.login).toHaveBeenCalledWith("ada@example.com", "password-123");
    expect(await screen.findByText("Home page")).toBeInTheDocument();
  });

  it("shows the server's message when login fails", async () => {
    auth.login.mockResolvedValue({ ok: false, message: "Invalid email or password" });
    const user = userEvent.setup();
    renderAt("/login-test", <Login />);
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Invalid email or password")).toBeInTheDocument();
  });
});

describe("Sign-up page", () => {
  it("lists every problem and needs the demo-shop box ticked", async () => {
    const user = userEvent.setup();
    renderAt("/signup-test", <SignUp />);
    await user.type(screen.getByLabelText("Full name"), "Al");
    await user.type(screen.getByLabelText("Email address"), "not-an-email");
    await user.type(screen.getByLabelText("Phone number"), "123");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByLabelText("Full name")).toHaveAccessibleDescription(/at least 3/);
    expect(screen.getByLabelText("Email address")).toHaveAccessibleDescription(/valid email/);
    expect(screen.getByLabelText("Phone number")).toHaveAccessibleDescription(/valid number/);
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(/at least 8/);
    expect(screen.getByRole("checkbox")).toHaveAccessibleDescription(/tick this box/);
    expect(post).not.toHaveBeenCalled();
  });

  it("creates the account and sends the shopper to log in", async () => {
    post.mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    renderAt("/signup-test", <SignUp />);
    await user.type(screen.getByLabelText("Full name"), "Ada Lovelace");
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Phone number"), "+44 20 7946 0018");
    await user.type(screen.getByLabelText("Password"), "a-good-password");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(post).toHaveBeenCalledWith("/api/v1/auth/register", expect.objectContaining({ email: "ada@example.com", fullname: "Ada Lovelace" }));
    expect(await screen.findByText("Login page")).toBeInTheDocument();
  });

  it("shows server field errors (e.g. email already used) on the right field", async () => {
    post.mockRejectedValue({ response: { data: { message: "Email already in use", errors: [{ email: "Email already in use" }] } } });
    const user = userEvent.setup();
    renderAt("/signup-test", <SignUp />);
    await user.type(screen.getByLabelText("Full name"), "Ada Lovelace");
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Phone number"), "+44 20 7946 0018");
    await user.type(screen.getByLabelText("Password"), "a-good-password");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByLabelText("Email address")).toHaveAccessibleDescription("Email already in use");
  });
});
