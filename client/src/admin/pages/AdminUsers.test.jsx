import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AuthContext from "../../context/AuthContext";
import { FullAdminRoute } from "../../context/FullAdminRoute";
import AdminLayout from "../components/AdminLayout";
import AdminUsers from "./AdminUsers";

const listUsers = vi.fn();
const deleteUser = vi.fn();
vi.mock("../../services/adminService", () => ({
  listUsers: (...a) => listUsers(...a),
  deleteUser: (...a) => deleteUser(...a),
}));
vi.mock("../inbox/useUnreadCount", () => ({ default: () => 0 }));

const ADMIN = { _id: "a1", fullname: "Store Owner", email: "owner@example.com", role: "admin" };
const DEMO = { _id: "d1", fullname: "Demo Admin", email: "demo-admin@eaglestore.example", role: "demo_admin" };
const USERS = [
  { ...ADMIN, phone: "+1 555 000 0001", isEmailVerified: true, createdAt: "2026-11-01T10:00:00Z", orderCount: 0 },
  { _id: "a2", fullname: "Co Owner", email: "partner@example.com", role: "admin", phone: "+1 555 000 0002", isEmailVerified: true, createdAt: "2026-11-02T10:00:00Z", orderCount: 0 },
  { _id: "u1", fullname: "Grace Hopper", email: "grace@example.com", role: "user", phone: "+1 202 555 0147", isEmailVerified: true, createdAt: "2026-12-01T10:00:00Z", orderCount: 2 },
  { _id: "u2", fullname: "Alan Turing", email: "alan@example.com", role: "user", phone: "+44 20 7946 0000", isEmailVerified: false, createdAt: "2026-12-02T10:00:00Z", orderCount: 0 },
];

let auth;
const renderAt = (url, user = ADMIN) => {
  auth = { user, showNotice: vi.fn(), logout: vi.fn() };
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<h1>Overview page</h1>} />
            <Route path="users" element={<FullAdminRoute><AdminUsers /></FullAdminRoute>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
};

beforeEach(() => {
  listUsers.mockReset().mockResolvedValue(USERS.map((u) => ({ ...u })));
  deleteUser.mockReset().mockResolvedValue();
});

describe("Admin users page", () => {
  it("lists every account, with delete only for customers", async () => {
    renderAt("/admin/users");
    expect(await screen.findByText("Grace Hopper")).toBeInTheDocument();
    expect(screen.getByText("2 customer accounts, 2 admins")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /users/i })).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Delete Grace Hopper" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete Alan Turing" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete Store Owner" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete Co Owner" })).not.toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByText("Not verified")).toBeInTheDocument();
  });

  it("filters by search and account type", async () => {
    const user = userEvent.setup();
    renderAt("/admin/users");
    await screen.findByText("Grace Hopper");

    await user.click(screen.getByRole("button", { name: "Admins" }));
    expect(screen.queryByText("Grace Hopper")).not.toBeInTheDocument();
    expect(screen.getByText("Co Owner")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All" }));
    await user.type(screen.getByRole("searchbox", { name: "Search users" }), "alan@");
    expect(screen.getByText("Alan Turing")).toBeInTheDocument();
    expect(screen.queryByText("Grace Hopper")).not.toBeInTheDocument();
  });

  it("asks before deleting, then removes the row", async () => {
    const user = userEvent.setup();
    renderAt("/admin/users");
    await user.click(await screen.findByRole("button", { name: "Delete Grace Hopper" }));

    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText(/2 orders stay in Orders/)).toBeInTheDocument();
    expect(deleteUser).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Delete account" }));
    expect(deleteUser).toHaveBeenCalledWith("u1");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Grace Hopper")).not.toBeInTheDocument();
    expect(auth.showNotice).toHaveBeenCalledWith("Grace Hopper's account was deleted.", expect.objectContaining({ type: "success" }));
  });

  it("keeps the dialog open with the server's message when deleting fails", async () => {
    deleteUser.mockRejectedValue(new Error("Run supabase/delete-users.sql in the Supabase SQL Editor, then try again."));
    const user = userEvent.setup();
    renderAt("/admin/users");
    await user.click(await screen.findByRole("button", { name: "Delete Grace Hopper" }));
    await user.click(screen.getByRole("button", { name: "Delete account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("delete-users.sql");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText("Grace Hopper", { selector: "strong" })).toBeInTheDocument();
  });

  it("is hidden from the demo admin: no link, and the page sends them to the overview", async () => {
    renderAt("/admin/users", DEMO);
    expect(await screen.findByText("Overview page")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /users/i })).not.toBeInTheDocument();
    expect(listUsers).not.toHaveBeenCalled();
  });
});
