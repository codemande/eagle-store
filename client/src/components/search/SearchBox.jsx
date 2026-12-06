import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { FiSearch, FiX } from "react-icons/fi";
import "./SearchBox.css";

// Search form used in the header and on the shop page.
// Submitting sends the shopper to /shop?search=<term>. On the shop page the
// other filters in the address bar (category, price, sort) are kept.
// variant: "header" (white text on the dark header), "mobile" or "page".
function SearchBox({ variant = "header", onSearch }) {
  const [params] = useSearchParams();
  const current = params.get("search") || "";
  const [term, setTerm] = useState(current);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const inputRef = useRef(null);

  // /shop?...&search=term, keeping the shop's other filters when on /shop.
  function shopUrl(value) {
    const next = new URLSearchParams(pathname === "/shop" ? params : undefined);
    if (value) next.set("search", value);
    else next.delete("search");
    const query = next.toString();
    return query ? `/shop?${query}` : "/shop";
  }

  // Keep the box in step with the address bar (e.g. after "Clear search").
  useEffect(() => {
    setTerm(current);
  }, [current]);

  function handleSubmit(e) {
    e.preventDefault();
    const value = term.trim();
    navigate(shopUrl(value));
    if (onSearch) onSearch(value);
  }

  // An empty box means "no search": drop ?search= so all plants show again.
  function showAllIfSearching() {
    if (current) navigate(shopUrl(""));
  }

  function clearTerm() {
    setTerm("");
    showAllIfSearching();
    inputRef.current?.focus();
  }

  function handleChange(e) {
    const value = e.target.value;
    setTerm(value);
    if (value.trim() === "") showAllIfSearching();
  }

  return (
    <form className={`search-box search-box--${variant}`} role="search" onSubmit={handleSubmit}>
      {variant !== "header" && <FiSearch className="search-box-icon" aria-hidden="true" />}
      <input
        ref={inputRef}
        type="search"
        className="search-box-input"
        placeholder="Search plants..."
        aria-label="Search products"
        value={term}
        maxLength={100}
        onChange={handleChange}
      />
      {term && (
        <button type="button" className="search-box-clear" aria-label="Clear search" onClick={clearTerm}>
          <FiX />
        </button>
      )}
      {variant === "header" ? (
        <button type="submit" className="search-box-submit search-box-submit--icon" aria-label="Search">
          <FiSearch />
        </button>
      ) : (
        <button type="submit" className="search-box-submit">Search</button>
      )}
    </form>
  );
}

export default SearchBox;
