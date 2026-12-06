// The shop's filter and sort options. They live in the address bar
// (/shop?category=indoor&price=80-100&sort=price-asc&search=fern), so any
// filtered view can be bookmarked or shared.

export const CATEGORY_OPTIONS = [
  { value: "", label: "All plants" },
  { value: "indoor", label: "Indoor" },
  { value: "outdoor", label: "Outdoor" },
];

export const PRICE_OPTIONS = [
  { value: "", label: "Any price" },
  { value: "under-80", label: "Under $80", maxPrice: 79.99 },
  { value: "80-100", label: "$80 – $100", minPrice: 80, maxPrice: 100 },
  { value: "over-100", label: "Over $100", minPrice: 100.01 },
];

export const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Name: A to Z" },
  { value: "rating", label: "Top rated" },
];

const valid = (options, value) => (options.some((o) => o.value === value) ? value : "");

// Reads the address bar into clean filter values (unknown values are ignored).
export function readFilters(params) {
  return {
    search: (params.get("search") || "").trim(),
    category: valid(CATEGORY_OPTIONS, params.get("category") || ""),
    price: valid(PRICE_OPTIONS, params.get("price") || ""),
    sort: valid(SORT_OPTIONS, params.get("sort") || "") || "featured",
  };
}

// What the API needs for those filters.
export function toApiQuery({ search, category, price, sort }) {
  const range = PRICE_OPTIONS.find((o) => o.value === price) || {};
  return {
    search,
    category,
    sort: sort === "featured" ? "" : sort,
    minPrice: range.minPrice,
    maxPrice: range.maxPrice,
  };
}

export const hasActiveFilters = (f) => Boolean(f.search || f.category || f.price);
