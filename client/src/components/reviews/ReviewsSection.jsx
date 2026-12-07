import { useCallback, useContext, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BadgeCheck, MessageSquarePlus, Pencil, Trash2 } from "lucide-react";
import AuthContext from "../../context/AuthContext";
import StarRating from "../product/StarRating";
import ReviewForm from "./ReviewForm";
import {
  getReviews,
  getMyReview,
  createReview,
  updateReview,
  deleteReview,
} from "../../services/reviewService";
import "./Reviews.css";
import { canViewAdmin } from "../../context/roles";

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// "Delete" asks once more inline, so a review is never removed by a slip.
function DeleteButton({ onConfirm, label = "Delete" }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!asking) {
    return (
      <button type="button" className="review-link review-link--danger" onClick={() => setAsking(true)}>
        <Trash2 size={14} aria-hidden="true" /> {label}
      </button>
    );
  }
  return (
    <span className="review-confirm" role="group" aria-label="Confirm delete">
      <span>Delete this review?</span>
      <button
        type="button"
        className="review-link review-link--danger"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onConfirm();
          } finally {
            setBusy(false);
            setAsking(false);
          }
        }}
      >
        {busy ? "Deleting…" : "Yes, delete"}
      </button>
      <button type="button" className="review-link" onClick={() => setAsking(false)} disabled={busy}>
        Keep it
      </button>
    </span>
  );
}

function ReviewItem({ review, isMine, canDelete, onDelete }) {
  return (
    <li className="review-item">
      <div className="review-item-head">
        <StarRating value={review.rating} showCount={false} size={15} />
        <span className="review-item-author">
          {review.author}
          {isMine && <span className="review-you">You</span>}
        </span>
        {review.verifiedPurchase && (
          <span className="review-verified">
            <BadgeCheck size={14} aria-hidden="true" /> Verified buyer
          </span>
        )}
      </div>
      <p className="review-item-body">{review.body}</p>
      <div className="review-item-foot">
        <time dateTime={review.createdAt}>{formatDate(review.createdAt)}</time>
        {review.edited && <span className="review-edited">(edited)</span>}
        {canDelete && <DeleteButton onConfirm={() => onDelete(review)} label={isMine ? "Delete" : "Delete (admin)"} />}
      </div>
    </li>
  );
}

function RatingSummary({ summary }) {
  const { average, count, breakdown } = summary;
  return (
    <div className="review-summary">
      <div className="review-summary-score">
        <span className="review-summary-number">{count ? average.toFixed(1) : "–"}</span>
        <div>
          <StarRating value={average} showCount={false} size={18} />
          <p className="review-summary-total">
            {count ? `Based on ${count} ${count === 1 ? "review" : "reviews"}` : "No reviews yet"}
          </p>
        </div>
      </div>
      <ul className="review-bars" aria-label="Ratings breakdown">
        {[5, 4, 3, 2, 1].map((n) => {
          const amount = breakdown?.[n] || 0;
          const pct = count ? Math.round((amount / count) * 100) : 0;
          return (
            <li key={n} className="review-bar">
              <span className="review-bar-label">{n} star</span>
              <span className="review-bar-track" aria-hidden="true">
                <span className="review-bar-fill" style={{ width: `${pct}%` }} />
              </span>
              <span className="review-bar-count">
                <span className="visually-hidden">{`${n} stars: `}</span>
                {amount}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const EMPTY_SUMMARY = { average: 0, count: 0, breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };

// Ratings summary, the shopper's own review (write / edit / delete) and the
// list of reviews with "Show more". Calls onSummary when the numbers change
// so the top of the product page stays in step.
function ReviewsSection({ product, onSummary }) {
  const { user, loading: authLoading, showNotice } = useContext(AuthContext);
  const location = useLocation();
  const productId = product._id;
  // The demo admin sees the admin delete button too (the server refuses it).
  const isAdmin = canViewAdmin(user);

  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState(product.rating ? { ...EMPTY_SUMMARY, ...product.rating } : EMPTY_SUMMARY);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const [mine, setMine] = useState(null);
  const [mode, setMode] = useState("idle"); // idle | writing | editing

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getReviews(productId, 1);
      setReviews(data.reviews);
      setSummary(data.summary);
      setPage(1);
      setHasMore(data.hasMore);
      onSummary?.(data.summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [productId, onSummary]);

  useEffect(() => {
    load();
  }, [load]);

  // The shopper's own review (only when logged in).
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setMine(null);
      return;
    }
    let cancelled = false;
    getMyReview(productId)
      .then((r) => {
        if (!cancelled) setMine(r);
      })
      .catch(() => {
        if (!cancelled) setMine(null);
      });
    return () => {
      cancelled = true;
    };
  }, [productId, user, authLoading]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const data = await getReviews(productId, page + 1);
      setReviews((list) => [...list, ...data.reviews.filter((r) => !list.some((x) => x._id === r._id))]);
      setPage(data.page);
      setHasMore(data.hasMore);
    } catch (err) {
      showNotice?.(err.message);
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleCreate(values) {
    const { review, message } = await createReview({ productId, ...values });
    setMine(review);
    setMode("idle");
    showNotice?.(message);
    await load();
  }

  async function handleUpdate(values) {
    const { review, message } = await updateReview(mine._id, values);
    setMine(review);
    setMode("idle");
    showNotice?.(message);
    await load();
  }

  async function handleDelete(review) {
    try {
      const message = await deleteReview(review._id);
      if (mine && review._id === mine._id) setMine(null);
      showNotice?.(message);
      await load();
    } catch (err) {
      showNotice?.(err.message);
    }
  }

  // ---- "write a review" panel ----
  let writePanel;
  if (authLoading) {
    writePanel = null;
  } else if (!user) {
    writePanel = (
      <div className="review-cta">
        <p>Bought this plant? Share how it's doing.</p>
        <Link to="/login" state={{ from: `${location.pathname}#reviews` }} className="review-btn review-btn--primary">
          Log in to write a review
        </Link>
      </div>
    );
  } else if (mode === "writing" || (mode === "editing" && mine)) {
    writePanel = (
      <div className="review-panel">
        <h3 className="review-panel-title">{mode === "editing" ? "Edit your review" : "Write a review"}</h3>
        <ReviewForm
          initial={mode === "editing" ? mine : null}
          submitLabel={mode === "editing" ? "Save changes" : "Post review"}
          onSubmit={mode === "editing" ? handleUpdate : handleCreate}
          onCancel={() => setMode("idle")}
        />
      </div>
    );
  } else if (mine) {
    writePanel = (
      <div className="review-panel review-panel--mine">
        <h3 className="review-panel-title">Your review</h3>
        <StarRating value={mine.rating} showCount={false} size={16} />
        <p className="review-item-body">{mine.body}</p>
        <div className="review-item-foot">
          <button type="button" className="review-link" onClick={() => setMode("editing")}>
            <Pencil size={14} aria-hidden="true" /> Edit
          </button>
          <DeleteButton onConfirm={() => handleDelete(mine)} />
        </div>
      </div>
    );
  } else {
    writePanel = (
      <div className="review-cta">
        <p>Tried this plant? Help other plant lovers choose.</p>
        <button type="button" className="review-btn review-btn--primary" onClick={() => setMode("writing")}>
          <MessageSquarePlus size={18} aria-hidden="true" /> Write a review
        </button>
      </div>
    );
  }

  return (
    <section className="reviews" id="reviews" aria-labelledby="reviews-title">
      <h2 id="reviews-title" className="reviews-title">Customer reviews</h2>

      <div className="reviews-layout">
        <aside className="reviews-side">
          <RatingSummary summary={summary} />
          {writePanel}
        </aside>

        <div className="reviews-main">
          {loading && (
            <ul className="review-list" aria-busy="true" aria-label="Loading reviews">
              {[0, 1, 2].map((i) => (
                <li key={i} className="review-item">
                  <span className="skeleton skeleton-line" style={{ width: 120 }} />
                  <span className="skeleton skeleton-line" style={{ width: "90%", marginTop: 12 }} />
                  <span className="skeleton skeleton-line" style={{ width: "60%", marginTop: 8 }} />
                </li>
              ))}
            </ul>
          )}

          {!loading && error && (
            <div className="reviews-state reviews-state--error" role="alert">
              <p>{error}</p>
              <button type="button" className="review-btn review-btn--ghost" onClick={load}>Try again</button>
            </div>
          )}

          {!loading && !error && reviews.length === 0 && (
            <div className="reviews-state">
              <p className="reviews-state-title">No reviews yet</p>
              <p>Be the first to tell others how {product.name} is growing.</p>
            </div>
          )}

          {!loading && !error && reviews.length > 0 && (
            <>
              <ul className="review-list">
                {reviews.map((r) => {
                  const isMine = Boolean(mine && mine._id === r._id);
                  return (
                    <ReviewItem
                      key={r._id}
                      review={r}
                      isMine={isMine}
                      canDelete={isAdmin || isMine}
                      onDelete={handleDelete}
                    />
                  );
                })}
              </ul>
              {hasMore && (
                <button type="button" className="review-btn review-btn--ghost reviews-more" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? "Loading…" : "Show more reviews"}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default ReviewsSection;
