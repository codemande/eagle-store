import { supabase, fromRow, isInvalidId } from "../db/supabase.js";
import { ApiError } from "../utils/api-error.js";

const TABLE = "products";

// camelCase API fields -> columns. Unlisted fields are ignored.
const COLUMN_MAP = {
  name: "name",
  slug: "slug",
  description: "description",
  price: "price",
  image: "image",
  category: "category",
  stock: "stock",
  isFeatured: "is_featured",
  trackStock: "track_stock",
};

export const slugify = (name) =>
  String(name)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

const toColumns = (fields) => {
  const row = {};
  for (const [key, value] of Object.entries(fields)) {
    if (COLUMN_MAP[key] && value !== undefined) row[COLUMN_MAP[key]] = value;
  }
  if (row.slug) row.slug = slugify(row.slug);
  return row;
};

// Without the track_stock column (pre shop-features.sql), stock is untracked.
const toProduct = (row) => {
  const product = fromRow(row);
  if (product) {
    product.price = Number(product.price);
    product.stock = Number(product.stock) || 0;
    product.trackStock = Boolean(product.trackStock);
  }
  return product;
};

// Database internals only appear in 500s, which are hidden in production.
const handle = (error) => {
  if (error.code === "23505") throw new ApiError(409, "A product with this name (or web address) already exists. Please choose a different name.");
  if (error.code === "23514") {
    throw new ApiError(400, "Invalid product data: price and stock cannot be negative, and category must be \"indoor\" or \"outdoor\"");
  }
  if (error.code === "42703" || error.code === "PGRST204") {
    throw new ApiError(
      500,
      "The products table is missing the track_stock column. Run supabase/shop-features.sql in the Supabase SQL Editor."
    );
  }
  if (error.code === "23502") throw new ApiError(400, "Invalid product data: a required field is missing");
  if (error.code === "22P02") {
    throw new ApiError(400, "Invalid product data: a field has the wrong type (for example, price must be a number)");
  }
  throw new ApiError(500, `Database error: ${error.message}`);
};

// Makes a search term safe inside a PostgREST "or" filter.
export const cleanSearchTerm = (raw) =>
  String(raw ?? "")
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);

// Allow-lists: anything else is ignored.
export const PRODUCT_CATEGORIES = ["indoor", "outdoor"];
export const PRODUCT_SORTS = ["featured", "newest", "price-asc", "price-desc", "name", "rating"];

const SORT_ORDER = {
  // "featured" = oldest first; the home page relies on this order.
  featured: ["created_at", { ascending: true }],
  newest: ["created_at", { ascending: false }],
  "price-asc": ["price", { ascending: true }],
  "price-desc": ["price", { ascending: false }],
  name: ["name", { ascending: true }],
  rating: ["created_at", { ascending: true }],
};

export const parseProductQuery = (query = {}) => {
  const first = (v) => (Array.isArray(v) ? v[0] : v);
  const num = (v) => {
    const raw = first(v);
    if (raw === undefined || raw === null || raw === "") return undefined;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const category = String(first(query.category) ?? "").toLowerCase();
  const sort = String(first(query.sort) ?? "").toLowerCase();
  return {
    search: first(query.search ?? query.query) ?? "",
    category: PRODUCT_CATEGORIES.includes(category) ? category : undefined,
    sort: PRODUCT_SORTS.includes(sort) ? sort : "featured",
    minPrice: num(query.minPrice),
    maxPrice: num(query.maxPrice),
  };
};

// Reviews table missing (shop-features.sql not run): treat as no reviews.
const isMissingTable = (error) => error?.code === "PGRST205" || error?.code === "42P01";

// -> Map(productId -> { average, count, breakdown })
export const loadRatings = async (productIds) => {
  const ratings = new Map();
  if (productIds.length === 0) return ratings;
  const { data, error } = await supabase
    .from("reviews")
    .select("product_id, rating")
    .in("product_id", productIds);
  if (error) {
    if (isMissingTable(error)) return ratings;
    throw new ApiError(500, `Could not load ratings: ${error.message}`);
  }
  for (const { product_id: id, rating } of data) {
    const r = ratings.get(id) || { total: 0, count: 0, breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
    r.total += rating;
    r.count += 1;
    r.breakdown[rating] = (r.breakdown[rating] || 0) + 1;
    ratings.set(id, r);
  }
  return ratings;
};

export const ratingSummary = (r) => ({
  average: r && r.count ? Math.round((r.total / r.count) * 10) / 10 : 0,
  count: r ? r.count : 0,
  breakdown: r ? r.breakdown : { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
});

const withRatings = async (products) => {
  const ratings = await loadRatings(products.map((p) => p._id));
  for (const p of products) {
    const { average, count } = ratingSummary(ratings.get(p._id));
    p.rating = { average, count };
  }
  return products;
};

// Options: search, category, minPrice, maxPrice, sort (default "featured").
export const listProducts = async ({ search, category, minPrice, maxPrice, sort = "featured" } = {}) => {
  let query = supabase.from(TABLE).select("*");

  const term = cleanSearchTerm(search);
  if (term) {
    // Quoted to preserve spaces.
    const pattern = `"%${term}%"`;
    query = query.or(
      `name.ilike.${pattern},description.ilike.${pattern},category.ilike.${pattern}`
    );
  }
  if (category) query = query.eq("category", category);
  if (minPrice !== undefined) query = query.gte("price", minPrice);
  if (maxPrice !== undefined) query = query.lte("price", maxPrice);

  const [column, options] = SORT_ORDER[sort] || SORT_ORDER.featured;
  query = query.order(column, options);
  // Tie-breaker for a stable order.
  if (column !== "created_at") query = query.order("created_at", { ascending: true });

  const { data, error } = await query;
  if (error) handle(error);
  const products = await withRatings(data.map(toProduct));

  if (sort === "rating") {
    // Highest average, then most reviews; unrated last.
    products.sort((a, b) =>
      b.rating.average - a.rating.average || b.rating.count - a.rating.count
    );
  }
  return products;
};

export const findProductBySlug = async (slug) => {
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq("slug", String(slug).toLowerCase())
    .maybeSingle();
  if (error) handle(error);
  if (!data) return null;
  const [product] = await withRatings([toProduct(data)]);
  return product;
};

export const findProductById = async (id) => {
  const { data, error } = await supabase.from(TABLE).select("*").eq("id", id).maybeSingle();
  if (error) {
    if (isInvalidId(error)) return null;
    handle(error);
  }
  return toProduct(data);
};

export const createProduct = async (fields) => {
  const row = toColumns({ ...fields, slug: fields.slug || slugify(fields.name) });
  if (!row.slug) throw new ApiError(400, "The name needs at least one letter or number");
  const { data, error } = await supabase.from(TABLE).insert(row).select("*").single();
  if (error) handle(error);
  return toProduct(data);
};

export const updateProductById = async (id, fields) => {
  const row = toColumns(fields);
  if (Object.keys(row).length === 0) throw new ApiError(400, "No valid fields to update");
  const { data, error } = await supabase
    .from(TABLE)
    .update({ ...row, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) {
    if (isInvalidId(error)) return null;
    handle(error);
  }
  return toProduct(data);
};

export const deleteProductById = async (id) => {
  const { data, error } = await supabase
    .from(TABLE)
    .delete()
    .eq("id", id)
    .select("id, image")
    .maybeSingle();
  if (error) {
    if (isInvalidId(error)) return null;
    handle(error);
  }
  return data;
};
