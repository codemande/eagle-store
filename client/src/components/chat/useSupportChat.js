import { useCallback, useEffect, useRef, useState } from "react";
import { getSupportChat } from "../../services/supportChatService";
import { MY_INBOX_CHANGED_EVENT, announceMyInboxChange } from "../../services/myMessagesService";

// Free-tier friendly polling: quick while the panel is open, slow while it is
// closed, and nothing while the tab is hidden.
export const OPEN_POLL_MS = 12_000;
export const CLOSED_POLL_MS = 60_000;

// Chat data for a logged-in shopper. enabled: false (logged out, admin) does nothing.
export default function useSupportChat({ enabled, open }) {
  const [state, setState] = useState({ conversation: null, unread: 0, setupNeeded: false, loaded: false, error: "" });
  const openRef = useRef(open);
  const busy = useRef(false);
  const again = useRef(false);
  const unreadRef = useRef(0);
  openRef.current = open;

  const refresh = useCallback(
    async ({ silent = true } = {}) => {
      if (!enabled) return;
      // One request at a time; a call made meanwhile runs right after.
      if (busy.current) {
        again.current = true;
        return;
      }
      busy.current = true;
      const reading = openRef.current;
      try {
        const data = await getSupportChat({ read: reading, silent });
        // Replies were just marked read: let the header badge catch up.
        if (reading && unreadRef.current > 0 && data.unread < unreadRef.current) announceMyInboxChange();
        unreadRef.current = data.unread;
        setState({ ...data, loaded: true, error: "" });
      } catch (err) {
        setState((prev) => ({ ...prev, loaded: true, error: err.message }));
      } finally {
        busy.current = false;
        if (again.current) {
          again.current = false;
          refresh();
        }
      }
    },
    [enabled]
  );

  // Reset when the account changes.
  useEffect(() => {
    unreadRef.current = 0;
    setState({ conversation: null, unread: 0, setupNeeded: false, loaded: false, error: "" });
    if (enabled) refresh();
  }, [enabled, refresh]);

  // Opening the panel loads straight away (and marks replies read).
  useEffect(() => {
    if (enabled && open) refresh();
  }, [enabled, open, refresh]);

  useEffect(() => {
    if (!enabled) return undefined;
    const tick = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = setInterval(tick, open ? OPEN_POLL_MS : CLOSED_POLL_MS);
    document.addEventListener("visibilitychange", tick);
    // The Inbox page read or sent something: catch up while closed.
    const onInboxChange = () => {
      if (!openRef.current) refresh();
    };
    window.addEventListener(MY_INBOX_CHANGED_EVENT, onInboxChange);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener(MY_INBOX_CHANGED_EVENT, onInboxChange);
    };
  }, [enabled, open, refresh]);

  const setConversation = useCallback((conversation) => {
    setState((prev) => ({ ...prev, conversation, setupNeeded: false, error: "" }));
  }, []);

  return { ...state, refresh, setConversation };
}
