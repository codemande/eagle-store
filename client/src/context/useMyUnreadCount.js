import { useCallback, useContext, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import AuthContext from "./AuthContext";
import { MY_INBOX_CHANGED_EVENT, getMyUnreadCount } from "../services/myMessagesService";

const POLL_MS = 120_000;

// Unread replies from the store, for the Inbox links. 0 when logged out.
export default function useMyUnreadCount() {
  const { user } = useContext(AuthContext);
  const [unread, setUnread] = useState(0);
  const { pathname } = useLocation();
  const userId = user?._id;

  const refresh = useCallback(() => {
    if (!userId) return;
    getMyUnreadCount().then(setUnread);
  }, [userId]);

  useEffect(() => {
    if (!userId) setUnread(0);
    else refresh();
  }, [userId, refresh, pathname]);

  useEffect(() => {
    if (!userId) return undefined;
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = setInterval(onVisible, POLL_MS);
    window.addEventListener(MY_INBOX_CHANGED_EVENT, refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener(MY_INBOX_CHANGED_EVENT, refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId, refresh]);

  return unread;
}
