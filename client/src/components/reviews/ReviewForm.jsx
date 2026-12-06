import { useId, useState } from "react";
import { Star } from "lucide-react";
import Spinner from "../loading/Spinner";

const RATING_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
const MAX = 1000;

// Five radio buttons drawn as stars. Arrow keys move between them (native
// radio behaviour) and screen readers hear "4 stars, Very good".
function StarInput({ value, onChange, error }) {
  const name = useId();
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <fieldset className="star-input" aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-err` : undefined}>
      <legend className="review-form-label">Your rating</legend>
      <div className="star-input-row" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            className={`star-input-star${n <= shown ? " is-on" : ""}`}
            onMouseEnter={() => setHover(n)}
          >
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
            />
            <Star size={28} strokeWidth={1.5} aria-hidden="true" />
            <span className="visually-hidden">{`${n} ${n === 1 ? "star" : "stars"}, ${RATING_WORDS[n]}`}</span>
          </label>
        ))}
        <span className="star-input-word" aria-hidden="true">{RATING_WORDS[shown] || "Tap a star"}</span>
      </div>
      {error && <p className="review-form-error" id={`${name}-err`}>{error}</p>}
    </fieldset>
  );
}

// Write or edit a review. `initial` fills the form when editing.
function ReviewForm({ initial, onSubmit, onCancel, submitLabel = "Post review" }) {
  const textId = useId();
  const [rating, setRating] = useState(initial?.rating || 0);
  const [body, setBody] = useState(initial?.body || "");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  function check() {
    const found = {};
    if (!rating) found.rating = "Please choose a rating from 1 to 5 stars";
    const text = body.trim();
    if (text.length < 3) found.body = "Please write at least a few words (3 characters or more)";
    else if (text.length > MAX) found.body = `Your review can be at most ${MAX.toLocaleString()} characters`;
    return found;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    const found = check();
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await onSubmit({ rating, body: body.trim() });
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="review-form" onSubmit={handleSubmit} noValidate>
      <StarInput
        value={rating}
        onChange={(n) => {
          setRating(n);
          if (errors.rating) setErrors((x) => ({ ...x, rating: undefined }));
        }}
        error={errors.rating}
      />

      <div className="review-form-field">
        <label htmlFor={textId} className="review-form-label">Your review</label>
        <textarea
          id={textId}
          rows={4}
          value={body}
          maxLength={MAX}
          placeholder="How is it growing? Size, health on arrival, care tips..."
          onChange={(e) => {
            setBody(e.target.value);
            if (errors.body) setErrors((x) => ({ ...x, body: undefined }));
          }}
          aria-invalid={Boolean(errors.body)}
          aria-describedby={`${textId}-hint${errors.body ? ` ${textId}-err` : ""}`}
        />
        <div className="review-form-meta">
          {errors.body ? (
            <p className="review-form-error" id={`${textId}-err`}>{errors.body}</p>
          ) : <span />}
          <span id={`${textId}-hint`} className="review-form-count">{body.length}/{MAX}</span>
        </div>
      </div>

      {formError && <p className="review-form-error review-form-error--box" role="alert">{formError}</p>}

      <div className="review-form-actions">
        <button type="submit" className="review-btn review-btn--primary" disabled={saving}>
          {saving ? <span className="es-btn-loading"><Spinner /> Saving…</span> : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="review-btn review-btn--ghost" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export default ReviewForm;
