import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Database,
  Inbox as InboxIcon,
  Mail,
  MailOpen,
  Phone,
  Reply,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import AuthContext from "../../context/AuthContext";
import { isDemoAdmin } from "../../context/roles";
import {
  announceInboxChange,
  deleteMessage,
  getMessage,
  listMessages,
  replyToMessage,
  updateMessage,
} from "../../services/inboxService";
import ConfirmDialog from "../components/ConfirmDialog";
import { ErrorState, LoadingRows } from "../components/States";
import { firstName, fullDate, initials, replyLink, shortDate } from "../inbox/inboxFormat";

const VIEWS = [
  { id: "inbox", label: "Inbox", count: "inbox" },
  { id: "unread", label: "Unread", count: "unread" },
  { id: "read", label: "Read" },
  { id: "archived", label: "Archived", count: "archived" },
];
const VIEW_IDS = VIEWS.map((v) => v.id);

const EMPTY_TEXT = {
  inbox: "No messages yet. When someone writes to you on the Contact page, it shows up here.",
  unread: "You're all caught up. There are no unread messages.",
  read: "No read messages in the inbox.",
  archived: "Nothing archived. Archive a message to tidy it away without deleting it.",
};

function AdminInbox() {
  const { user, showNotice } = useContext(AuthContext);
  const demo = isDemoAdmin(user);
  const [params, setParams] = useSearchParams();
  const view = VIEW_IDS.includes(params.get("view")) ? params.get("view") : "inbox";
  const page = Math.max(parseInt(params.get("page"), 10) || 1, 1);
  const openId = params.get("open");

  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [detailError, setDetailError] = useState("");
  const [busy, setBusy] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState("");
  const listRef = useRef(null);
  const headingRef = useRef(null);
  const focusDetail = useRef(false);

  // Server-side search, after a short pause in typing.
  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const updateParams = useCallback(
    (changes) => {
      const p = new URLSearchParams(params);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === undefined || value === "" || (key === "view" && value === "inbox") || (key === "page" && value === 1)) {
          p.delete(key);
        } else {
          p.set(key, String(value));
        }
      }
      setParams(p, { replace: true });
    },
    [params, setParams]
  );

  const load = useCallback(
    ({ silent = false } = {}) => {
      setError("");
      if (!silent) setData(null);
      return listMessages({ view, search, page })
        .then(setData)
        .catch((err) => setError(err.message));
    },
    [view, search, page]
  );

  useEffect(() => {
    load();
  }, [load]);

  // A new search starts at page 1.
  const firstSearch = useRef(true);
  useEffect(() => {
    if (firstSearch.current) {
      firstSearch.current = false;
      return;
    }
    if (page !== 1) updateParams({ page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Open the message in ?open= (marks it read on the server).
  useEffect(() => {
    if (!openId) {
      setSelected(null);
      setDetailError("");
      return;
    }
    let cancelled = false;
    setDraft("");
    setDetailError("");
    setSelected((current) => (current?._id === openId ? current : null));
    getMessage(openId)
      .then((msg) => {
        if (cancelled) return;
        setSelected(msg);
        setData((d) => {
          if (!d) return d;
          const before = d.messages.find((m) => m._id === msg._id);
          const becameRead = before && !before.readAt && msg.readAt;
          return {
            ...d,
            messages: d.messages.map((m) => (m._id === msg._id ? { ...m, readAt: msg.readAt } : m)),
            counts: becameRead ? { ...d.counts, unread: Math.max(0, d.counts.unread - 1) } : d.counts,
          };
        });
        if (msg.readAt) announceInboxChange();
      })
      .catch((err) => !cancelled && setDetailError(err.status === 404 ? "This message was deleted or doesn't exist." : err.message));
    return () => {
      cancelled = true;
    };
  }, [openId]);

  // Layout effect: focus moves in the same commit that shows the message, so it
  // can never land after the admin has started typing a reply.
  useLayoutEffect(() => {
    if (selected && focusDetail.current) {
      focusDetail.current = false;
      headingRef.current?.focus();
    }
  }, [selected]);

  function openMessage(id) {
    focusDetail.current = true;
    updateParams({ open: id });
  }

  function closeMessage() {
    const id = openId;
    updateParams({ open: null });
    // Put focus back on the message in the list.
    requestAnimationFrame(() => listRef.current?.querySelector(`[data-id="${id}"]`)?.focus());
  }

  function onListKeyDown(e) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = [...(listRef.current?.querySelectorAll("button[data-id]") || [])];
    const index = items.indexOf(document.activeElement);
    if (index === -1) return;
    e.preventDefault();
    const next = items[Math.min(items.length - 1, Math.max(0, index + (e.key === "ArrowDown" ? 1 : -1)))];
    next?.focus();
  }

  async function change(changes, { close = false } = {}) {
    if (!selected) return;
    setBusy(Object.keys(changes)[0]);
    try {
      const { message, notice } = await updateMessage(selected._id, changes);
      setSelected(message);
      showNotice(notice, { type: "success", title: "Inbox updated" });
      announceInboxChange();
      if (close) updateParams({ open: null });
      await load({ silent: true });
    } catch (err) {
      if (err.code !== "DEMO_READ_ONLY") showNotice(err.message, { type: "error", title: "Couldn't update the message" });
    } finally {
      setBusy("");
    }
  }

  async function sendReply(e) {
    e.preventDefault();
    const body = draft.trim();
    if (!selected || !body || busy) return;
    setBusy("reply");
    try {
      const { thread, notice } = await replyToMessage(selected._id, body);
      setSelected(thread);
      setDraft("");
      showNotice(notice, { type: "success", title: "Reply sent" });
      announceInboxChange();
      await load({ silent: true });
    } catch (err) {
      if (err.code !== "DEMO_READ_ONLY") showNotice(err.message, { type: "error", title: "Couldn't send the reply" });
    } finally {
      setBusy("");
    }
  }

  async function remove() {
    setBusy("delete");
    try {
      await deleteMessage(selected._id);
      setConfirmDelete(false);
      showNotice(`The message from ${selected.name} was deleted.`, { type: "success", title: "Message deleted" });
      announceInboxChange();
      updateParams({ open: null });
      await load({ silent: true });
    } catch (err) {
      setConfirmDelete(false);
      if (err.code !== "DEMO_READ_ONLY") showNotice(err.message, { type: "error", title: "Couldn't delete the message" });
    } finally {
      setBusy("");
    }
  }

  const counts = data?.counts;
  const messages = data?.messages || [];
  const hasOpen = !!openId;

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <h1>Inbox</h1>
          <p className="adm-muted">Messages people send you through the Contact page.</p>
        </div>
      </div>

      <details className="adm-help">
        <summary>How the inbox works</summary>
        <ul>
          <li>Every message sent on the Contact page is saved here. If email is set up, you also get a copy by email.</li>
          <li>Opening a message marks it as read. Use <strong>Mark unread</strong> to come back to it later.</li>
          <li>Type an answer and press <strong>Send reply</strong>. It is emailed to them, and if they were logged in it also shows in their Inbox, where they can answer back.</li>
          <li>When they answer, the conversation comes back to your inbox as unread, even if you archived it.</li>
          <li><strong>Archive</strong> tidies a message away and you can bring it back any time. <strong>Delete</strong> removes it for good.</li>
        </ul>
      </details>

      {data?.setupNeeded ? (
        <SetupNeeded onRetry={() => load()} />
      ) : (
        <>
          <div className="adm-tabs" role="tablist" aria-label="Filter messages">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={view === v.id}
                className={view === v.id ? "is-active" : ""}
                onClick={() => updateParams({ view: v.id, page: 1, open: null })}
              >
                {v.label}
                {counts && v.count && <span className="adm-tab-count">{counts[v.count]}</span>}
              </button>
            ))}
          </div>

          <div className={`adm-inbox${hasOpen ? " has-open" : ""}`}>
            <section className="adm-inbox-list" aria-label="Messages">
              <div className="adm-inbox-search">
                <label className="adm-search">
                  <Search size={17} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder={demo ? "Search is off in demo mode" : "Search name, email or message"}
                    aria-label="Search messages"
                    value={query}
                    disabled={demo}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              </div>

              {error && <ErrorState message={error} onRetry={() => load()} />}
              {!error && !data && <LoadingRows rows={5} label="Loading messages" />}

              {data && messages.length === 0 && (
                <div className="adm-state">
                  <InboxIcon size={32} aria-hidden="true" />
                  <p>{search ? `No messages match "${search}".` : EMPTY_TEXT[view]}</p>
                </div>
              )}

              {messages.length > 0 && (
                <ul className="adm-inbox-items" ref={listRef} onKeyDown={onListKeyDown}>
                  {messages.map((m) => {
                    const unread = !m.readAt;
                    const active = m._id === openId;
                    return (
                      <li key={m._id}>
                        <button
                          type="button"
                          data-id={m._id}
                          className={`adm-inbox-item${unread ? " is-unread" : ""}${active ? " is-active" : ""}`}
                          aria-current={active ? "true" : undefined}
                          onClick={() => openMessage(m._id)}
                        >
                          <span className="adm-inbox-avatar" aria-hidden="true">{initials(m.name)}</span>
                          <span className="adm-inbox-item-body">
                            <span className="adm-inbox-item-top">
                              <span className="adm-inbox-name">
                                {unread && <span className="adm-inbox-dot" />}
                                {m.name}
                                {unread && <span className="adm-sr"> (unread)</span>}
                              </span>
                              <time className="adm-inbox-date" dateTime={m.createdAt}>{shortDate(m.createdAt)}</time>
                            </span>
                            <span className="adm-inbox-snippet">
                              {m.lastReplyFrom === "store" && <span className="adm-inbox-tag">You replied</span>}
                              {m.lastReplyFrom === "customer" && <span className="adm-inbox-tag adm-inbox-tag--new">New reply</span>}
                              {m.message}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {data && data.total > 0 && (
                <div className="adm-inbox-pager">
                  <span className="adm-muted">
                    {(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} of {data.total}
                  </span>
                  <span>
                    <button
                      type="button"
                      className="adm-icon-btn"
                      aria-label="Newer messages"
                      disabled={data.page <= 1}
                      onClick={() => updateParams({ page: data.page - 1, open: null })}
                    >
                      <ChevronLeft size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="adm-icon-btn"
                      aria-label="Older messages"
                      disabled={data.page >= data.totalPages}
                      onClick={() => updateParams({ page: data.page + 1, open: null })}
                    >
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  </span>
                </div>
              )}
            </section>

            <section className="adm-inbox-detail" aria-label="Message">
              {!hasOpen && (
                <div className="adm-state adm-inbox-placeholder">
                  <Mail size={32} aria-hidden="true" />
                  <p>Choose a message to read it.</p>
                </div>
              )}

              {hasOpen && (
                <button type="button" className="adm-back adm-inbox-back" onClick={closeMessage}>
                  <ArrowLeft size={16} aria-hidden="true" /> Back to messages
                </button>
              )}

              {hasOpen && detailError && <ErrorState message={detailError} />}
              {hasOpen && !detailError && !selected && <LoadingRows rows={3} label="Opening message" />}

              {hasOpen && selected && (
                <article className="adm-message">
                  <header className="adm-message-head">
                    <span className="adm-inbox-avatar adm-inbox-avatar--lg" aria-hidden="true">{initials(selected.name)}</span>
                    <div className="adm-message-who">
                      <h2 ref={headingRef} tabIndex={-1}>{selected.name}</h2>
                      {demo ? (
                        <span className="adm-muted">{selected.email}</span>
                      ) : (
                        <a href={`mailto:${selected.email}`} className="adm-link">{selected.email}</a>
                      )}
                      {selected.phone && (
                        <span className="adm-message-phone">
                          <Phone size={14} aria-hidden="true" />
                          {demo ? selected.phone : <a href={`tel:${selected.phone.replace(/[^\d+]/g, "")}`} className="adm-link">{selected.phone}</a>}
                        </span>
                      )}
                    </div>
                    <div className="adm-message-tools">
                      <button
                        type="button"
                        className="adm-icon-btn"
                        disabled={!!busy}
                        aria-label={selected.readAt ? "Mark unread" : "Mark read"}
                        title={selected.readAt ? "Mark unread" : "Mark read"}
                        onClick={() => change({ read: !selected.readAt })}
                      >
                        {busy === "read" ? <span className="adm-spinner adm-spinner--sm" aria-hidden="true" /> : selected.readAt ? <Mail size={18} aria-hidden="true" /> : <MailOpen size={18} aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        className="adm-icon-btn"
                        disabled={!!busy}
                        aria-label={selected.archivedAt ? "Move to inbox" : "Archive"}
                        title={selected.archivedAt ? "Move to inbox" : "Archive"}
                        onClick={() => change({ archived: !selected.archivedAt }, { close: true })}
                      >
                        {busy === "archived" ? <span className="adm-spinner adm-spinner--sm" aria-hidden="true" /> : selected.archivedAt ? <ArchiveRestore size={18} aria-hidden="true" /> : <Archive size={18} aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        className="adm-icon-btn adm-icon-btn--danger"
                        disabled={!!busy}
                        aria-label="Delete"
                        title="Delete"
                        onClick={() => setConfirmDelete(true)}
                      >
                        <Trash2 size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </header>

                  <p className="adm-message-meta">
                    <time dateTime={selected.createdAt}>Received {fullDate(selected.createdAt)}</time>
                    {selected.hasAccount && <span className="adm-pill adm-pill--muted">Has an account</span>}
                    {selected.archivedAt && (
                      <span className="adm-pill adm-pill--muted"><Archive size={13} aria-hidden="true" /> Archived</span>
                    )}
                  </p>

                  <ol className="adm-thread" aria-label="Conversation">
                    <li className="adm-bubble">
                      <span className="adm-bubble-who">{selected.name}</span>
                      <div className="adm-bubble-body">{selected.message}</div>
                    </li>
                    {(selected.replies || []).map((r) => (
                      <li key={r._id} className={`adm-bubble${r.from === "store" ? " adm-bubble--store" : ""}`}>
                        <span className="adm-bubble-who">
                          {r.from === "store" ? "You replied" : selected.name}
                          <time dateTime={r.createdAt}>{shortDate(r.createdAt)}</time>
                        </span>
                        <div className="adm-bubble-body">{r.body}</div>
                      </li>
                    ))}
                  </ol>

                  <form className="adm-reply" onSubmit={sendReply} noValidate>
                    <label htmlFor="adm-reply-text">Reply to {firstName(selected.name)}</label>
                    <textarea
                      id="adm-reply-text"
                      rows={4}
                      maxLength={2000}
                      value={draft}
                      disabled={demo || busy === "reply"}
                      placeholder={demo ? "Replying is off in demo mode" : "Write your answer..."}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) sendReply(e);
                      }}
                    />
                    <p className="adm-hint">
                      {selected.hasAccount
                        ? "Sent to their email and shown in their Inbox on the website."
                        : "Sent to their email. They wrote without logging in, so it only goes by email."}
                    </p>
                    <div className="adm-reply-actions">
                      {!demo && (
                        <a href={replyLink(selected)} className="adm-btn adm-btn--ghost">
                          <Reply size={17} aria-hidden="true" /> Use my email app
                        </a>
                      )}
                      <button type="submit" className="adm-btn adm-btn--primary" disabled={demo || busy === "reply" || !draft.trim()}>
                        {busy === "reply" ? <span className="adm-spinner adm-spinner--sm" aria-hidden="true" /> : <Send size={17} aria-hidden="true" />}
                        {busy === "reply" ? "Sending..." : "Send reply"}
                      </button>
                    </div>
                  </form>
                </article>
              )}
            </section>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this message?"
        message={`The message from ${selected?.name || "this sender"} will be removed for good. To keep it out of the way instead, use Archive.`}
        confirmLabel="Delete message"
        busy={busy === "delete"}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

function SetupNeeded({ onRetry }) {
  return (
    <section className="adm-card adm-setup">
      <span className="adm-stat-icon adm-setup-icon"><Database size={20} aria-hidden="true" /></span>
      <h2>One quick step to switch on the inbox</h2>
      <p className="adm-muted">The database needs two new columns to remember which messages you have read or archived.</p>
      <ol>
        <li>Open your project in Supabase and go to <strong>SQL Editor</strong>.</li>
        <li>Paste the contents of <code>supabase/contact-inbox.sql</code> and press <strong>Run</strong>.</li>
        <li>Come back here and press <strong>Check again</strong>.</li>
      </ol>
      <button type="button" className="adm-btn adm-btn--primary" onClick={onRetry}>Check again</button>
    </section>
  );
}

export default AdminInbox;
