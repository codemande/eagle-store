import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import "./styles/ShopProduct.css";
import { getProducts } from "../../services/productService";
import SearchBox from "../search/SearchBox";
import ProductCard, { ProductCardSkeleton, ProductGrid } from "../product/ProductCard";
import {
  CATEGORY_OPTIONS,
  PRICE_OPTIONS,
  SORT_OPTIONS,
  readFilters,
  toApiQuery,
  hasActiveFilters,
} from "../shop/shopFilters";

function FilterGroup({ label, name, options, value, onChange }) {
  return (
    <div className="shop-filter-group" role="group" aria-label={label}>
      <span className="shop-filter-label">{label}</span>
      <div className="shop-chips">
        {options.map((o) => (
          <button
            key={o.value || "all"}
            type="button"
            className={`shop-chip${value === o.value ? " is-active" : ""}`}
            aria-pressed={value === o.value}
            onClick={() => onChange(name, o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ShopProduct() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const { search, category, price, sort } = filters;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getProducts(toApiQuery({ search, category, price, sort }))
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch((err) => {
        if (!cancelled) setError(String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [search, category, price, sort, reloadKey]);

  // Changes one filter in the address bar and keeps the others.
  const setFilter = useCallback(
    (name, value) => {
      const next = new URLSearchParams(params);
      if (!value || (name === "sort" && value === "featured")) next.delete(name);
      else next.set(name, value);
      setParams(next);
    },
    [params, setParams]
  );

  const clearFilters = () => {
    const next = new URLSearchParams();
    if (sort !== "featured") next.set("sort", sort);
    setParams(next);
  };

  const active = hasActiveFilters(filters);
  const countText = loading
    ? "Loading plants…"
    : `${items.length} ${items.length === 1 ? "plant" : "plants"}${search ? ` for "${search}"` : ""}`;

  return (
    <div className="shopProduct-container">
      <div className="shop-toolbar">
        <div className="shop-toolbar-top">
          <div className="shop-search">
            <SearchBox variant="page" />
          </div>
          <label className="shop-sort">
            <span>Sort by</span>
            <select value={sort} onChange={(e) => setFilter("sort", e.target.value)}>
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="shop-filters">
          <SlidersHorizontal className="shop-filters-icon" size={18} strokeWidth={1.75} aria-hidden="true" />
          <FilterGroup label="Category" name="category" options={CATEGORY_OPTIONS} value={category} onChange={setFilter} />
          <FilterGroup label="Price" name="price" options={PRICE_OPTIONS} value={price} onChange={setFilter} />
        </div>

        <div className="shop-result-bar">
          <p className="shop-count" aria-live="polite">{countText}</p>
          {active && (
            <button type="button" className="shop-clear" onClick={clearFilters}>
              <RotateCcw size={14} strokeWidth={2} aria-hidden="true" /> Clear filters
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="shop-state shop-state--error" role="alert">
          <p className="shop-state-title">We couldn't load the plants.</p>
          <p className="shop-state-text">{error}</p>
          <button type="button" className="shop-state-btn" onClick={() => setReloadKey((k) => k + 1)}>
            Try again
          </button>
        </div>
      )}

      {!error && loading && (
        <ProductGrid aria-busy="true" aria-label="Loading plants">
          {Array.from({ length: 6 }, (_, i) => <ProductCardSkeleton key={i} />)}
        </ProductGrid>
      )}

      {!error && !loading && items.length === 0 && (
        <div className="shop-state">
          <p className="shop-state-title">
            {search ? `No plants match "${search}"` : "No plants match these filters"}
          </p>
          <p className="shop-state-text">
            {active
              ? "Try another word, a different price, or clear the filters to see everything."
              : "There are no products yet."}
          </p>
          {active && (
            <button type="button" className="shop-state-btn" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}

      {!error && !loading && items.length > 0 && (
        <ProductGrid>
          {items.map((p) => <ProductCard key={p._id} product={p} />)}
        </ProductGrid>
      )}
    </div>
  );
}

export default ShopProduct;
