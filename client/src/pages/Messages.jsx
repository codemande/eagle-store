import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, MailOpen, Send } from "lucide-react";
import PageHero from "../components/orders/PageHero";
import SideMenu from "../user/component/SideMenu";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";
import AuthContext from "../context/AuthContext";
import {
  announceMyInboxChange,
  getMyMessage,
  listMyMessages,
  replyToMyMessage,
} from "../services/myMessagesService";
import { fullDate, shortDate } from "../admin/inbox/inboxFormat";
import "../user/user.css";
import "../components/orders/Orders.css";
import "../components/messages/Messages.css";
import Seo from "../seo/Seo";
import ChatButton from "../components/chat/ChatButton";

const REPLY_MAX = 2000;

function Messages() {
  const { showNotice } = useContext(AuthContext);
  const [params, setParams] = useSearchParams();
  const openId = params.get("open");

  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [thread, setThread] = useState(null);
  const [threadError, setThreadError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const headingRef = useRef(null);
  const focusHeading = useRef(false);

  const loadList = useCallback(() => {
    setError("");
    return listMyMessages()
      .then((data) => setList(data.messages))
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  // Opening a conversation marks the store's replies read.
  useEffect(() => {
    setThread(null);
    setThreadError("");
    setDraft("");
    if (!openId) return undefined;
    let cancelled = false;
    getMyMessage(openId)
      .then((msg) => {
        if (cancelled) return;
        focusHeading.current = true;
        setThread(msg);
        setList((l) => l?.map((m) => (m._id === msg._id ? msg : m)) ?? l);
        announceMyInboxChange();
      })
      .catch((err) => !cancelled && setThreadError(err.status === 404 ? "We couldn't find this conversation." : err.message));
    return () => {
      cancelled = true;
    };
  }, [openId]);

  // Move focus to the conversation once, in the same commit that shows it.
  // (A delayed focus could land after the shopper started typing a reply and
  // swallow their keystrokes.)
  const threadId = thread?._id;
  useLayoutEffect(() => {
    if (!threadId || !focusHeading.current) return;
    focusHeading.current = false;
    headingRef.current?.focus();
  }, [threadId]);

  function open(id) {
    setParams(id ? { open: id } : {}, { replace: false });
  }

  async function sendReply(e) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const msg = await replyToMyMessage(thread._id, body);
      setThread(msg);
      setDraft("");
      setList((l) => l?.map((m) => (m._id === msg._id ? msg : m)) ?? l);
      showNotice("We'll answer here and by email.", { type: "success", title: "Reply sent" });
    } catch (err) {
      showNotice(err.message, { type: "error", title: "Reply not sent" });
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <Seo title="Inbox" description="Your messages with Eagle Store." noindex />
      <PageHero image="/account-header.jpg" kicker="INBOX" title="Your Messages" />

      <div className="user-container orders-layout">
        <SideMenu />

        <div className="user-second-container">
          <div className="user-second-header msg-header">
            <p>Inbox</p>
            <ChatButton className="order-btn order-btn--outline msg-new">Write to us</ChatButton>
          </div>
          <hr />

          {!openId && (
            <>
              {!list && !error && (
                <div className="msg-list" aria-busy="true" aria-label="Loading your messages">
                  {[0, 1, 2].map((i) => (
                    <div className="msg-row msg-row--skeleton" key={i} aria-hidden="true">
                      <span className="skeleton skeleton-line" style={{ width: "40%", height: 14 }} />
                      <span className="skeleton skeleton-line" style={{ width: "75%" }} />
                    </div>
                  ))}
                </div>
              )}
              {error && (
                <div className="orders-empty">
                  <p className="order-error" role="alert">{error}</p>
                  <button type="button" className="order-btn order-btn--outline" onClick={loadList}>Try again</button>
                </div>
              )}

              {list && list.length === 0 && (
                <div className="orders-empty msg-empty">
                  <MailOpen size={36} aria-hidden="true" />
                  <p>No messages yet.</p>
                  <p className="order-muted">
                    Questions about a plant or an order? Write to us in the chat and our replies will show up here.
                  </p>
                  <ChatButton className="order-btn">Write to us</ChatButton>
                </div>
              )}

              {list && list.length > 0 && (
                <ul className="msg-list">
                  {list.map((m) => {
                    const last = m.replies[m.replies.length - 1];
                    const preview = last ? `${last.from === "store" ? "Eagle Store" : "You"}: ${last.body}` : m.message;
                    return (
                      <li key={m._id}>
                        <button type="button" className={`msg-row${m.unreadReplies ? " is-unread" : ""}`} onClick={() => open(m._id)}>
                          <span className="msg-row-main">
                            <span className="msg-row-top">
                              <span className="msg-row-title">
                                {m.unreadReplies > 0 && <span className="msg-dot" aria-hidden="true" />}
                                {m.message.length > 60 ? `${m.message.slice(0, 60)}...` : m.message}
                              </span>
                              <time className="order-muted msg-row-date" dateTime={m.lastActivityAt}>{shortDate(m.lastActivityAt)}</time>
                            </span>
                            <span className="msg-row-preview">{preview}</span>
                            <span className="msg-row-status">
                              {m.unreadReplies > 0
                                ? <span className="msg-badge msg-badge--new">{m.unreadReplies === 1 ? "New reply" : `${m.unreadReplies} new replies`}</span>
                                : <StatusText message={m} />}
                            </span>
                          </span>
                          <ChevronRight size={20} aria-hidden="true" className="order-muted" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {list && list.length > 0 && (
                <p className="msg-footnote order-muted">Only messages you send while logged in show here. We also answer by email.</p>
              )}
            </>
          )}

          {openId && (
            <div className="msg-thread-wrap">
              <button type="button" className="msg-back" onClick={() => open(null)}>
                <ArrowLeft size={16} aria-hidden="true" /> All messages
              </button>

              {threadError && <p className="order-error" role="alert">{threadError}</p>}
              {!thread && !threadError && (
                <div className="msg-list" aria-busy="true" aria-label="Opening conversation">
                  <span className="skeleton skeleton-line" style={{ width: "60%", height: 16 }} />
                </div>
              )}

              {thread && (
                <>
                  <h2 ref={headingRef} tabIndex={-1} className="msg-thread-title">Your message from {fullDate(thread.createdAt)}</h2>
                  <p className="order-muted msg-thread-status"><StatusText message={thread} /></p>

                  <ol className="msg-thread" aria-label="Conversation">
                    <li className="msg-bubble msg-bubble--you">
                      <span className="msg-bubble-who">You <time dateTime={thread.createdAt}>{shortDate(thread.createdAt)}</time></span>
                      <div className="msg-bubble-body">{thread.message}</div>
                    </li>
                    {thread.replies.map((r) => (
                      <li key={r._id} className={`msg-bubble ${r.from === "store" ? "msg-bubble--store" : "msg-bubble--you"}`}>
                        <span className="msg-bubble-who">
                          {r.from === "store" ? "Eagle Store" : "You"} <time dateTime={r.createdAt}>{shortDate(r.createdAt)}</time>
                        </span>
                        <div className="msg-bubble-body">{r.body}</div>
                      </li>
                    ))}
                  </ol>

                  <form className="msg-reply" onSubmit={sendReply} noValidate>
                    <label htmlFor="msg-reply-text">Reply</label>
                    <textarea
                      id="msg-reply-text"
                      rows={4}
                      maxLength={REPLY_MAX}
                      value={draft}
                      disabled={sending}
                      placeholder="Write your reply..."
                      onChange={(e) => setDraft(e.target.value)}
                    />
                    <div className="msg-reply-foot">
                      <span className="order-muted">{draft.length}/{REPLY_MAX}</span>
                      <button type="submit" className="order-btn" disabled={sending || !draft.trim()}>
                        <Send size={16} aria-hidden="true" /> {sending ? "Sending..." : "Send reply"}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <HomeDivider2 />
      <Footer />
    </div>
  );
}

function StatusText({ message }) {
  const last = message.replies[message.replies.length - 1];
  if (last?.from === "store") return <>Eagle Store replied {shortDate(last.createdAt)}</>;
  if (last?.from === "customer") return <>Waiting for our reply</>;
  if (message.seenAt) return <>Read by our team, reply coming soon</>;
  return <>Sent, not read yet</>;
}

export default Messages;
