import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FiSearch } from "react-icons/fi";
import "./SearchBox.css";

// Search form used in the header and on the shop page.
// Submitting sends the shopper to /shop?search=<term>.
// variant: "header" (white text on the dark header), "mobile" or "page".
function SearchBox({ variant = "header", onSearch }) {
  const [params] = useSearchParams();
  const current = params.get("search") || "";
  const [term, setTerm] = useState(current);
  const navigate = useNavigate();

  // Keep the box in step with the address bar (e.g. after "Clear search").
  useEffect(() => {
    setTerm(current);
  }, [current]);

  function handleSubmit(e) {
    e.preventDefault();
    const value = term.trim();
    navigate(value ? `/shop?search=${encodeURIComponent(value)}` : "/shop");
    if (onSearch) onSearch(value);
  }

  return (
    <form className={`search-box search-box--${variant}`} role="search" onSubmit={handleSubmit}>
      <input
        type="search"
        className="search-box-input"
        placeholder="Search plants..."
        aria-label="Search products"
        value={term}
        maxLength={100}
        onChange={(e) => setTerm(e.target.value)}
      />
      <button type="submit" className="search-box-button" aria-label="Search">
        <FiSearch />
      </button>
    </form>
  );
}

export default SearchBox;
