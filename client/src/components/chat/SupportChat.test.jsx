import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import AuthContext from "../../context/AuthContext";
import SupportChat from "./SupportChat";
import ChatButton from "./ChatButton";
import { hideChatLauncher } from "./chatVisibility";

const getSupportChat = vi.fn();
const sendSupportChat = vi.fn();
vi.mock("../../services/supportChatService", async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    getSupportChat: (...a) => getSupportChat(...a),
    sendSupportChat: (...a) => sendSupportChat(...a),
  };
});
vi.mock("../../services/myMessagesService", () => ({
  announceMyInboxChange: () => {},
  MY_INBOX_CHANGED_EVENT: "inbox:changed",
}));

const CONVO = {
  _id: "m1",
  message: "Is the snake plant pet friendly?",
  createdAt: "2026-12-01T10:00:00Z",
  seenAt: null,
  replies: [{ _id: "r1", from: "store", body: "It's mildly toxic, keep it away from pets.", createdAt: "2026-12-02T10:00:00Z", readAt: null }],
  unreadReplies: 1,
  lastActivityAt: "2026-12-02T10:00:00Z",
};

function LoginPage() {
  const location = useLocation();
  return <p>Login page from {location.state?.from}</p>;
}

let auth;
const renderAt = (url = "/shop") =>
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<ChatButton>Write to us</ChatButton>} />
        </Routes>
        <SupportChat />
      </MemoryRouter>
    </AuthContext.Provider>
  );

const launcher = () => screen.getByRole("button", { name: /chat with support/i });

beforeEach(() => {
  vi.clearAllMocks();
  auth = { user: { _id: "u1", fullname: "Grace Hopper", role: "user" }, loading: false, showNotice: vi.fn() };
  getSupportChat.mockResolvedValue({ conversation: null, unread: 0, setupNeeded: false });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("Support chat", () => {
  it("asks a logged-out visitor to log in and returns them afterwards", async () => {
    const user = userEvent.setup();
    auth = { user: null, loading: false, showNotice: vi.fn() };
    renderAt("/shop?sort=price");
    expect(launcher()).toHaveAttribute("aria-expanded", "false");
    await user.click(launcher());
    const dialog = screen.getByRole("dialog", { name: "Eagle Store Support" });
    expect(within(dialog).getByText("Log in to chat with our support team")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup");
    expect(getSupportChat).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("Login page from /shop?sort=price")).toBeInTheDocument();
  });

  it("shows the conversation, a welcome message and the unread badge", async () => {
    const user = userEvent.setup();
    getSupportChat.mockImplementation(({ read }) =>
      Promise.resolve(read
        ? { conversation: { ...CONVO, unreadReplies: 0 }, unread: 0, setupNeeded: false }
        : { conversation: CONVO, unread: 1, setupNeeded: false })
    );
    renderAt();
    await waitFor(() => expect(launcher()).toHaveAccessibleName("Chat with support, 1 new reply"));
    await user.click(launcher());
    const log = screen.getByRole("log");
    expect(within(log).getByText(/Questions about a plant, an order or delivery/)).toBeInTheDocument();
    expect(await within(log).findByText("It's mildly toxic, keep it away from pets.")).toBeInTheDocument();
    expect(within(log).getByText("Is the snake plant pet friendly?")).toBeInTheDocument();
    expect(getSupportChat).toHaveBeenCalledWith(expect.objectContaining({ read: true }));
    expect(screen.getByRole("link", { name: /open full inbox/i })).toHaveAttribute("href", "/messages");
  });

  it("sends with Enter, keeps Shift+Enter for new lines, and shows the reply", async () => {
    const user = userEvent.setup();
    sendSupportChat.mockResolvedValue({
      conversation: { ...CONVO, message: "Hello\nthere", replies: [], unreadReplies: 0 },
      started: true,
    });
    renderAt();
    await user.click(launcher());
    const box = screen.getByRole("textbox", { name: "Message" });
    await waitFor(() => expect(box).toHaveFocus());
    await user.type(box, "Hello{Shift>}{Enter}{/Shift}there");
    expect(box).toHaveValue("Hello\nthere");
    await user.keyboard("{Enter}");
    expect(sendSupportChat).toHaveBeenCalledWith("Hello\nthere");
    expect(await within(screen.getByRole("log")).findByText(/Hello\s+there/)).toBeInTheDocument();
    expect(box).toHaveValue("");
  });

  it("does not send an empty message", async () => {
    const user = userEvent.setup();
    renderAt();
    await user.click(launcher());
    const box = screen.getByRole("textbox", { name: "Message" });
    // The panel moves focus to the box on the next frame; let that happen first.
    await waitFor(() => expect(box).toHaveFocus());
    await user.type(box, "   {Enter}");
    expect(sendSupportChat).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Please write a message first.");
    expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  });

  it("keeps the draft and shows a toast when sending fails", async () => {
    const user = userEvent.setup();
    sendSupportChat.mockRejectedValue(new Error("We couldn't reach the store."));
    renderAt();
    await user.click(launcher());
    const box = screen.getByRole("textbox", { name: "Message" });
    // The panel moves focus to the box on the next frame; let that happen first.
    await waitFor(() => expect(box).toHaveFocus());
    await user.type(box, "Hi{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't reach the store.");
    expect(box).toHaveValue("Hi");
    expect(auth.showNotice).toHaveBeenCalledWith("We couldn't reach the store.", expect.objectContaining({ type: "error" }));
  });

  it("closes on Escape and returns focus to the button", async () => {
    const user = userEvent.setup();
    renderAt();
    await user.click(launcher());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Message" })).toHaveFocus());
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(launcher()).toHaveFocus());
    expect(launcher()).toHaveAttribute("aria-expanded", "false");
  });

  it("opens from any Write to us button", async () => {
    const user = userEvent.setup();
    renderAt();
    await user.click(screen.getByRole("button", { name: "Write to us" }));
    expect(screen.getByRole("dialog", { name: "Eagle Store Support" })).toBeInTheDocument();
  });

  it("is read-only for the demo admin", async () => {
    const user = userEvent.setup();
    auth = { user: { _id: "d1", fullname: "Demo Admin", role: "demo_admin" }, loading: false, showNotice: vi.fn() };
    renderAt();
    await user.click(launcher());
    expect(screen.getByRole("note")).toHaveTextContent(/read-only/);
    expect(screen.queryByRole("textbox", { name: "Message" })).not.toBeInTheDocument();
  });

  it("points a real admin to the admin inbox", async () => {
    const user = userEvent.setup();
    auth = { user: { _id: "a1", fullname: "Owner", role: "admin" }, loading: false, showNotice: vi.fn() };
    renderAt();
    await user.click(launcher());
    expect(screen.getByRole("link", { name: "Open admin inbox" })).toHaveAttribute("href", "/admin/inbox");
    expect(getSupportChat).not.toHaveBeenCalled();
  });

  it("polls quickly while open and slowly while closed", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderAt();
    await waitFor(() => expect(getSupportChat).toHaveBeenCalledTimes(1));
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(getSupportChat).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(31_000));
    expect(getSupportChat).toHaveBeenCalledTimes(2);

    await user.click(launcher());
    await waitFor(() => expect(getSupportChat).toHaveBeenCalledTimes(3));
    await act(() => vi.advanceTimersByTimeAsync(12_500));
    expect(getSupportChat).toHaveBeenCalledTimes(4);
    expect(getSupportChat).toHaveBeenLastCalledWith({ read: true, silent: true });
  });
});

describe("hideChatLauncher", () => {
  it("hides the button on admin, auth and payment pages only", () => {
    for (const path of ["/admin", "/admin/inbox", "/login", "/signup", "/forgot-password", "/reset-password/abc", "/checkout/pay/1"]) {
      expect(hideChatLauncher(path)).toBe(true);
    }
    for (const path of ["/", "/shop", "/product/aloe", "/cart", "/checkout", "/messages", "/contact", "/administrator"]) {
      expect(hideChatLauncher(path)).toBe(false);
    }
  });
});
