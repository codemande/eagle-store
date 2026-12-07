import { useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, ExternalLink, Headset, LogIn, MessageCircle, Send, ShieldCheck, X } from "lucide-react";
import AuthContext from "../../context/AuthContext";
import { isDemoAdmin } from "../../context/roles";
import { CHAT_MAX, chatLines, sendSupportChat } from "../../services/supportChatService";
import { announceMyInboxChange } from "../../services/myMessagesService";
import { shortDate } from "../../admin/inbox/inboxFormat";
import Spinner from "../loading/Spinner";
import { OPEN_CHAT_EVENT } from "./chatEvents";
import { hideChatLauncher } from "./chatVisibility";
import useSupportChat from "./useSupportChat";
import "./SupportChat.css";

const WELCOME = "Hi! 👋 Questions about a plant, an order or delivery? Send us a message and our team will reply here. We also answer by email.";
const COUNTER_FROM = CHAT_MAX - 200;
const MOBILE = "(max-width: 640px)";

const timeOf = (iso) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date().toDateString() === date.toDateString();
  return today ? date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : shortDate(iso);
};

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Floating "Chat with us" button and panel. Logged-in shoppers chat with the
// store (same conversations as the Inbox); visitors are asked to log in.
function SupportChat() {
  const { user, loading: authLoading, showNotice } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(null); // { body } while sending
  const [sendError, setSendError] = useState("");

  const launcherRef = useRef(null);
  const panelRef = useRef(null);
  const logRef = useRef(null);
  const inputRef = useRef(null);
  const ids = useId();
  const titleId = `${ids}-title`;
  const hintId = `${ids}-hint`;
  const errorId = `${ids}-error`;

  const isAdmin = user?.role === "admin";
  const demo = isDemoAdmin(user);
  const canChat = !!user && !isAdmin && !demo;
  const chat = useSupportChat({ enabled: !!user && !isAdmin, open });
  const lines = chatLines(chat.conversation);
  const launcherHidden = hideChatLauncher(location.pathname);
  const onCart = location.pathname === "/cart";

  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => launcherRef.current?.focus());
  }, []);

  // "Write to us" links anywhere on the site.
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, []);

  // Moving to another page closes the panel (e.g. "Open full inbox").
  const lastPath = useRef(location.pathname);
  useEffect(() => {
    if (lastPath.current !== location.pathname) setOpen(false);
    lastPath.current = location.pathname;
  }, [location.pathname]);

  // Focus the first useful control when the panel opens.
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      const target = inputRef.current && !inputRef.current.disabled
        ? inputRef.current
        : panelRef.current?.querySelector("[data-autofocus]") || panelRef.current;
      target?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [open, canChat, authLoading]);

  // Phones: the panel is a full-screen sheet, so keep the page behind it still.
  useEffect(() => {
    if (!open || !window.matchMedia?.(MOBILE).matches) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // Newest message in view.
  const count = lines.length + (pending ? 1 : 0);
  useLayoutEffect(() => {
    const log = logRef.current;
    if (log && open) log.scrollTop = log.scrollHeight;
  }, [count, open]);

  // Escape closes, wherever focus is (panel or launcher).
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented) close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  function onPanelKeyDown(event) {
    // Full-screen on phones: keep Tab inside the sheet.
    if (event.key === "Tab" && window.matchMedia?.(MOBILE).matches) {
      const items = [...panelRef.current.querySelectorAll(FOCUSABLE)];
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }
  }

  async function send(event) {
    event?.preventDefault();
    const body = draft.trim();
    if (!canChat || pending) return;
    if (!body) {
      setSendError("Please write a message first.");
      inputRef.current?.focus();
      return;
    }
    if (body.length > CHAT_MAX) {
      setSendError(`Messages can be at most ${CHAT_MAX.toLocaleString()} characters.`);
      return;
    }
    setSendError("");
    setPending({ body });
    setDraft("");
    try {
      const { conversation } = await sendSupportChat(body);
      chat.setConversation(conversation);
      announceMyInboxChange();
    } catch (err) {
      setDraft((current) => current || body);
      setSendError(err.message);
      showNotice?.(err.message, { type: "error", title: "Message not sent" });
    } finally {
      setPending(null);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  function onInputKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  function goToLogin() {
    navigate("/login", { state: { from: location.pathname + location.search } });
  }

  const unread = open ? 0 : chat.unread;
  const launcherLabel = unread > 0
    ? `Chat with support, ${unread} new ${unread === 1 ? "reply" : "replies"}`
    : "Chat with support";

  return (
    <>
      {!launcherHidden && (
        <button
          ref={launcherRef}
          type="button"
          className={`es-chat-launcher${open ? " is-open" : ""}${onCart ? " es-chat-launcher--cart" : ""}`}
          aria-label={launcherLabel}
          aria-expanded={open}
          aria-controls={open ? `${ids}-panel` : undefined}
          aria-haspopup="dialog"
          onClick={() => (open ? close() : setOpen(true))}
        >
          {open ? <X size={24} aria-hidden="true" /> : <MessageCircle size={26} aria-hidden="true" />}
          {unread > 0 && (
            <span className="es-chat-badge" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>
          )}
        </button>
      )}

      {open && (
        <div
          ref={panelRef}
          id={`${ids}-panel`}
          className="es-chat-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          tabIndex={-1}
          onKeyDown={onPanelKeyDown}
        >
          <header className="es-chat-head">
            <span className="es-chat-avatar" aria-hidden="true"><Headset size={20} /></span>
            <div className="es-chat-head-text">
              <h2 id={titleId}>Eagle Store Support</h2>
              <p>{canChat ? "We usually reply within a day" : "Chat with our team"}</p>
            </div>
            <button type="button" className="es-chat-icon-btn" onClick={close} aria-label="Close chat">
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          {authLoading && (
            <div className="es-chat-center" role="status">
              <Spinner /> <span>Loading…</span>
            </div>
          )}

          {!authLoading && !user && (
            <div className="es-chat-center es-chat-prompt">
              <span className="es-chat-prompt-icon" aria-hidden="true"><MessageCircle size={28} /></span>
              <h3>Log in to chat with our support team</h3>
              <p>Sign in so we can keep your conversation and reply to you here and by email.</p>
              <button type="button" className="es-chat-btn" onClick={goToLogin} data-autofocus>
                <LogIn size={18} aria-hidden="true" /> Log in
              </button>
              <p className="es-chat-small">
                New here?{" "}
                <Link to="/signup" state={{ from: location.pathname + location.search }}>Create an account</Link>
              </p>
              <p className="es-chat-small es-chat-muted">
                Prefer email? Use our <Link to="/contact">contact form</Link>.
              </p>
            </div>
          )}

          {!authLoading && isAdmin && (
            <div className="es-chat-center es-chat-prompt">
              <span className="es-chat-prompt-icon" aria-hidden="true"><ShieldCheck size={28} /></span>
              <h3>You're signed in as the store admin</h3>
              <p>Shopper chats arrive in your admin inbox. Answer them from there.</p>
              <Link to="/admin/inbox" className="es-chat-btn" data-autofocus>Open admin inbox</Link>
            </div>
          )}

          {!authLoading && user && !isAdmin && (
            <>
              <div
                ref={logRef}
                className="es-chat-log"
                role="log"
                aria-live="polite"
                aria-relevant="additions"
                aria-label="Conversation with Eagle Store Support"
              >
                <ChatBubble from="store" body={WELCOME} />

                {!chat.loaded && (
                  <p className="es-chat-status" role="status"><Spinner /> Loading your conversation…</p>
                )}
                {chat.setupNeeded && (
                  <p className="es-chat-status">
                    Chat isn't switched on for this store yet. Please use the <Link to="/contact">contact form</Link>.
                  </p>
                )}
                {chat.error && !chat.conversation && (
                  <p className="es-chat-status es-chat-status--error">
                    <AlertCircle size={16} aria-hidden="true" /> {chat.error}{" "}
                    <button type="button" className="es-chat-link-btn" onClick={() => chat.refresh({ silent: false })}>Try again</button>
                  </p>
                )}

                {lines.map((line) => (
                  <ChatBubble key={line._id} from={line.from} body={line.body} time={line.createdAt} />
                ))}
                {pending && <ChatBubble from="customer" body={pending.body} sending />}
              </div>

              {demo ? (
                <p className="es-chat-readonly" role="note">
                  The admin demo is read-only, so it can't send chat messages.
                </p>
              ) : (
                <form className="es-chat-compose" onSubmit={send} noValidate>
                  <label htmlFor={`${ids}-input`} className="visually-hidden">Message</label>
                  <textarea
                    id={`${ids}-input`}
                    ref={inputRef}
                    rows={1}
                    maxLength={CHAT_MAX}
                    value={draft}
                    placeholder="Write a message…"
                    aria-describedby={sendError ? errorId : hintId}
                    aria-invalid={sendError ? true : undefined}
                    disabled={chat.setupNeeded}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (sendError) setSendError("");
                    }}
                    onKeyDown={onInputKeyDown}
                  />
                  <button
                    type="submit"
                    className="es-chat-send"
                    aria-label={pending ? "Sending" : "Send message"}
                    disabled={!!pending || !draft.trim() || chat.setupNeeded}
                  >
                    {pending ? <Spinner /> : <Send size={18} aria-hidden="true" />}
                  </button>
                  <div className="es-chat-compose-foot">
                    {sendError
                      ? <span id={errorId} className="es-chat-error" role="alert">{sendError}</span>
                      : <span id={hintId} className="es-chat-muted">Enter to send, Shift+Enter for a new line</span>}
                    {draft.length >= COUNTER_FROM && (
                      <span className="es-chat-muted">{draft.length}/{CHAT_MAX.toLocaleString()}</span>
                    )}
                  </div>
                </form>
              )}

              <Link to="/messages" className="es-chat-inbox-link">
                Open full inbox <ExternalLink size={14} aria-hidden="true" />
              </Link>
            </>
          )}
        </div>
      )}
    </>
  );
}

function ChatBubble({ from, body, time, sending }) {
  const store = from === "store";
  return (
    <div className={`es-chat-msg ${store ? "es-chat-msg--store" : "es-chat-msg--you"}`}>
      <span className="visually-hidden">{store ? "Eagle Store Support said:" : "You said:"}</span>
      <div className="es-chat-bubble">{body}</div>
      <span className="es-chat-meta">
        {sending ? "Sending…" : time ? <time dateTime={time}>{timeOf(time)}</time> : store ? "Eagle Store Support" : ""}
      </span>
    </div>
  );
}

export default SupportChat;
