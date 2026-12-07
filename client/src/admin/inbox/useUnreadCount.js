import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { INBOX_CHANGED_EVENT, getUnreadCount } from "../../services/inboxService";

const POLL_MS = 60_000;

// Unread contact messages, for the Inbox badge. Refreshes on navigation,
// after inbox changes, when the tab regains focus, and once a minute.
export default function useUnreadCount() {
  const [unread, setUnread] = useState(0);
  const { pathname } = useLocation();

  const refresh = useCallback(() => {
    getUnreadCount().then(setUnread);
  }, []);

  useEffect(refresh, [refresh, pathname]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = setInterval(onVisible, POLL_MS);
    window.addEventListener(INBOX_CHANGED_EVENT, refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener(INBOX_CHANGED_EVENT, refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  return unread;
}
