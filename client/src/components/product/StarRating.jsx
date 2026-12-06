import { Star } from "lucide-react";

// Read-only star rating, e.g. ★★★★☆ (12). Partial stars are filled to the
// exact average. Screen readers hear "Rated 4.5 out of 5 (12 reviews)".
function StarRating({ value = 0, count, size = 16, showCount = true, className = "" }) {
  const rounded = Math.round(Number(value || 0) * 10) / 10;
  const label =
    count === 0
      ? "No reviews yet"
      : `Rated ${rounded} out of 5${count !== undefined ? ` (${count} ${count === 1 ? "review" : "reviews"})` : ""}`;

  return (
    <span className={`star-rating ${className}`}>
      <span className="star-rating-stars" role="img" aria-label={label}>
        {[0, 1, 2, 3, 4].map((i) => {
          const fill = Math.max(0, Math.min(1, rounded - i)) * 100;
          return (
            <span key={i} className="star-rating-star" style={{ width: size, height: size }}>
              <Star size={size} strokeWidth={1.5} className="star-rating-empty" aria-hidden="true" />
              <span className="star-rating-fill" style={{ width: `${fill}%` }}>
                <Star size={size} strokeWidth={1.5} aria-hidden="true" />
              </span>
            </span>
          );
        })}
      </span>
      {showCount && count !== undefined && (
        <span className="star-rating-count" aria-hidden="true">
          {count === 0 ? "No reviews yet" : `${rounded.toFixed(1)} (${count})`}
        </span>
      )}
    </span>
  );
}

export default StarRating;
