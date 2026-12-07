import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AuthContext from "../../context/AuthContext";
import AdminInbox from "./AdminInbox";
import { replyLink, shortDate } from "../inbox/inboxFormat";

const listMessages = vi.fn();
const getMessage = vi.fn();
const updateMessage = vi.fn();
const replyToMessage = vi.fn();
const deleteMessage = vi.fn();
vi.mock("../../services/inboxService", () => ({
  listMessages: (...a) => listMessages(...a),
  getMessage: (...a) => getMessage(...a),
  updateMessage: (...a) => updateMessage(...a),
  replyToMessage: (...a) => replyToMessage(...a),
  deleteMessage: (...a) => deleteMessage(...a),
  announceInboxChange: () => {},
}));

const MSG = {
  _id: "m1",
  name: "Ada Lovelace",
  email: "ada@example.com",
  phone: "+1 555 123 4567",
  message: "Do you ship monstera plants to Canada?",
  createdAt: "2026-12-01T10:00:00Z",
  readAt: null,
  archivedAt: null,
  hasAccount: true,
  replyCount: 0,
  lastReplyFrom: null,
};
const page = (messages, extra = {}) => ({
  messages,
  page: 1,
  pageSize: 20,
  total: messages.length,
  totalPages: 1,
  view: "inbox",
  counts: { inbox: messages.length, unread: messages.filter((m) => !m.readAt).length, archived: 0 },
  setupNeeded: false,
  ...extra,
});

let auth;
const renderAt = (url) =>
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/admin/inbox" element={<AdminInbox />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  auth = { user: { fullname: "Owner", role: "admin" }, showNotice: vi.fn() };
});

describe("Admin inbox", () => {
  it("lists messages with unread markers and counts", async () => {
    listMessages.mockResolvedValue(page([MSG, { ...MSG, _id: "m2", name: "Alan Turing", readAt: "2026-12-02T10:00:00Z" }]));
    renderAt("/admin/inbox");
    expect(await screen.findByRole("button", { name: /Ada Lovelace \(unread\)/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Alan Turing/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Unread 1/ })).toBeInTheDocument();
    expect(screen.getByText("Choose a message to read it.")).toBeInTheDocument();
  });

  it("opens a message, then sends a reply", async () => {
    const user = userEvent.setup();
    listMessages.mockResolvedValue(page([MSG]));
    getMessage.mockResolvedValue({ ...MSG, readAt: "2026-12-07T10:00:00Z", replies: [] });
    replyToMessage.mockResolvedValue({
      thread: { ...MSG, readAt: "2026-12-07T10:00:00Z", replies: [{ _id: "r1", from: "store", body: "Yes we do!", createdAt: "2026-12-07T11:00:00Z" }] },
      notice: "Reply sent: emailed to them and shown in their Inbox",
    });
    renderAt("/admin/inbox");
    await user.click(await screen.findByRole("button", { name: /Ada Lovelace/ }));

    const article = await screen.findByRole("article");
    expect(within(article).getByRole("heading", { name: "Ada Lovelace" })).toBeInTheDocument();
    expect(within(article).getByText(MSG.message)).toBeInTheDocument();
    expect(within(article).getByText(/shown in their Inbox on the website/)).toBeInTheDocument();

    const send = within(article).getByRole("button", { name: "Send reply" });
    expect(send).toBeDisabled();
    await user.type(within(article).getByLabelText("Reply to Ada"), "Yes we do!");
    await user.click(send);

    expect(replyToMessage).toHaveBeenCalledWith("m1", "Yes we do!");
    expect(await within(article).findByText("You replied")).toBeInTheDocument();
    expect(within(article).getByLabelText("Reply to Ada")).toHaveValue("");
    expect(auth.showNotice).toHaveBeenCalledWith(expect.stringMatching(/Reply sent/), expect.objectContaining({ type: "success" }));
  });

  it("asks before deleting", async () => {
    const user = userEvent.setup();
    listMessages.mockResolvedValue(page([MSG]));
    getMessage.mockResolvedValue({ ...MSG, readAt: "2026-12-07T10:00:00Z", replies: [] });
    deleteMessage.mockResolvedValue();
    renderAt("/admin/inbox?open=m1");
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("alertdialog");
    expect(deleteMessage).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Delete message" }));
    expect(deleteMessage).toHaveBeenCalledWith("m1");
  });

  it("explains the one-time database step when the columns are missing", async () => {
    listMessages.mockResolvedValue(page([], { setupNeeded: true }));
    renderAt("/admin/inbox");
    expect(await screen.findByText(/One quick step to switch on the inbox/)).toBeInTheDocument();
    expect(screen.getByText("supabase/contact-inbox.sql")).toBeInTheDocument();
  });

  it("turns off search and replying for the demo admin", async () => {
    auth.user = { fullname: "Demo", role: "demo_admin" };
    listMessages.mockResolvedValue(page([MSG]));
    getMessage.mockResolvedValue({ ...MSG, replies: [] });
    renderAt("/admin/inbox?open=m1");
    expect(await screen.findByRole("searchbox", { name: "Search messages" })).toBeDisabled();
    expect(await screen.findByLabelText("Reply to Ada")).toBeDisabled();
    expect(screen.queryByRole("link", { name: /Use my email app/ })).not.toBeInTheDocument();
  });
});

describe("inbox helpers", () => {
  it("builds a reply link with subject and quoted message", () => {
    const link = replyLink(MSG, "Eagle Store");
    expect(link.startsWith("mailto:ada@example.com?subject=Re%3A%20your%20message%20to%20Eagle%20Store&body=")).toBe(true);
    expect(decodeURIComponent(link.split("body=")[1])).toContain("> Do you ship monstera plants to Canada?");
  });

  it("formats dates compactly", () => {
    const now = new Date("2026-12-07T15:00:00");
    expect(shortDate("2026-12-07T09:05:00", now)).toMatch(/9:05/);
    expect(shortDate("2025-03-01T09:05:00", now)).toMatch(/2025/);
  });
});
