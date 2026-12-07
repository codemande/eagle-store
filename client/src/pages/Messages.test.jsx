import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import AuthContext from "../context/AuthContext";
import Messages from "./Messages";

const listMyMessages = vi.fn();
const getMyMessage = vi.fn();
const replyToMyMessage = vi.fn();
vi.mock("../services/myMessagesService", () => ({
  listMyMessages: (...a) => listMyMessages(...a),
  getMyMessage: (...a) => getMyMessage(...a),
  replyToMyMessage: (...a) => replyToMyMessage(...a),
  getMyUnreadCount: () => Promise.resolve(0),
  announceMyInboxChange: () => {},
  MY_INBOX_CHANGED_EVENT: "inbox:changed",
}));
// The page chrome is not under test.
vi.mock("../components/orders/PageHero", () => ({ default: () => null }));
vi.mock("../components/home/HomeDivider2", () => ({ default: () => null }));
vi.mock("../components/Footer", () => ({ default: () => null }));

const THREAD = {
  _id: "m1",
  message: "Is the snake plant pet friendly?",
  createdAt: "2026-12-01T10:00:00Z",
  seenAt: "2026-12-01T12:00:00Z",
  replies: [{ _id: "r1", from: "store", body: "Yes, it is safe for cats.", createdAt: "2026-12-02T10:00:00Z", readAt: null }],
  unreadReplies: 1,
  lastActivityAt: "2026-12-02T10:00:00Z",
};

let auth;
const renderAt = (url) =>
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[url]}>
        <Messages />
      </MemoryRouter>
    </AuthContext.Provider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  auth = { user: { _id: "u1", fullname: "Grace Hopper", role: "user" }, showNotice: vi.fn(), logout: vi.fn() };
});

describe("Shopper inbox", () => {
  it("shows an empty state whose Write to us buttons open the support chat", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    window.addEventListener("support-chat:open", onOpen);
    listMyMessages.mockResolvedValue({ messages: [], setupNeeded: false });
    renderAt("/messages");
    expect(await screen.findByText("No messages yet.")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "Write to us" });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[1]);
    expect(onOpen).toHaveBeenCalledTimes(1);
    window.removeEventListener("support-chat:open", onOpen);
  });

  it("lists conversations with new replies and opens one", async () => {
    const user = userEvent.setup();
    listMyMessages.mockResolvedValue({ messages: [THREAD], setupNeeded: false });
    getMyMessage.mockResolvedValue({ ...THREAD, unreadReplies: 0, replies: [{ ...THREAD.replies[0], readAt: "2026-12-07T10:00:00Z" }] });
    renderAt("/messages");
    expect(await screen.findByText("New reply")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /snake plant/ }));
    expect(await screen.findByText("Yes, it is safe for cats.")).toBeInTheDocument();
    expect(getMyMessage).toHaveBeenCalledWith("m1");
  });

  it("sends a reply", async () => {
    const user = userEvent.setup();
    listMyMessages.mockResolvedValue({ messages: [THREAD], setupNeeded: false });
    getMyMessage.mockResolvedValue({ ...THREAD, unreadReplies: 0 });
    replyToMyMessage.mockResolvedValue({
      ...THREAD,
      unreadReplies: 0,
      replies: [...THREAD.replies, { _id: "r2", from: "customer", body: "Thanks!", createdAt: "2026-12-07T10:00:00Z", readAt: null }],
    });
    renderAt("/messages?open=m1");
    // Opening the conversation focuses its heading; wait for that before typing.
    await waitFor(() => expect(screen.getByRole("heading", { name: /Your message from/ })).toHaveFocus());
    const box = screen.getByLabelText("Reply");
    await user.type(box, "Thanks!");
    expect(box).toHaveValue("Thanks!");
    const send = screen.getByRole("button", { name: /Send reply/ });
    expect(send).toBeEnabled();
    await user.click(send);
    expect(replyToMyMessage).toHaveBeenCalledWith("m1", "Thanks!");
    expect(await screen.findByText("Thanks!")).toBeInTheDocument();
    expect(screen.getByText("Waiting for our reply")).toBeInTheDocument();
  });
});
