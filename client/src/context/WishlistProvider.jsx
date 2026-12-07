import { useCallback, useContext, useEffect, useRef, useState } from "react";
import AuthContext from "./AuthContext";
import WishlistContext from "./WishlistContext";
import {
  fetchWishlist,
  addWishlistItem,
  removeWishlistItem,
  mergeWishlist,
} from "../services/wishlistService";

const STORAGE_KEY = "wishlist";

function readLocal() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.filter((id) => typeof id === "string" && id.length <= 64))];
  } catch {
    return [];
  }
}

function writeLocal(ids) {
  try {
    if (ids.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage may be blocked (private mode).
  }
}

// Guests: stored in localStorage. Members: stored on the account;
// guest items are merged in after login.
function WishlistProvider({ children }) {
  const { user, loading: authLoading, showNotice } = useContext(AuthContext);
  const userId = user?._id || null;

  const [ids, setIds] = useState(readLocal);
  const [ready, setReady] = useState(false);
  const guestHintShown = useRef(false);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    if (!userId) {
      setIds(readLocal());
      setReady(true);
      return;
    }

    setReady(false);
    (async () => {
      const local = readLocal();
      try {
        const serverIds = local.length ? await mergeWishlist(local) : await fetchWishlist();
        if (cancelled) return;
        if (local.length) writeLocal([]);
        setIds(serverIds);
      } catch (err) {
        if (cancelled) return;
        // Keep the current list if the request fails.
        setIds(local);
        console.error(err);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, authLoading]);

  const has = useCallback((id) => ids.includes(String(id)), [ids]);

  const toggle = useCallback(
    async (product) => {
      const id = String(product?._id ?? product?.id ?? "");
      if (!id) return;
      const saved = ids.includes(id);
      const next = saved ? ids.filter((x) => x !== id) : [id, ...ids];
      const previous = ids;
      setIds(next);

      if (!userId) {
        writeLocal(next);
        if (!saved && !guestHintShown.current) {
          guestHintShown.current = true;
          showNotice?.("Log in to keep your wishlist on your account.", {
            type: "info",
            title: "Saved on this device",
          });
        }
        return;
      }

      try {
        const serverIds = saved ? await removeWishlistItem(id) : await addWishlistItem(id);
        setIds(serverIds);
      } catch (err) {
        setIds(previous);
        showNotice?.(err.message, { type: "error", title: "Wishlist not updated" });
      }
    },
    [ids, userId, showNotice]
  );

  const value = { ids, count: ids.length, has, toggle, ready, isGuest: !userId };

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export default WishlistProvider;
