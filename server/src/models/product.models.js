import { supabase, fromRow, isInvalidId } from "../db/supabase.js";
import { ApiError } from "../utils/api-error.js";

const TABLE = "products";

// camelCase API fields -> table columns. Anything else in a request body is ignored.
const COLUMN_MAP = {
  name: "name",
  slug: "slug",
  description: "description",
  price: "price",
  image: "image",
  category: "category",
  stock: "stock",
  isFeatured: "is_featured",
};

// "Monstera Deliciosa (Large)!" -> "monstera-deliciosa-large"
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

// numeric columns come back as strings or numbers depending on size; keep numbers.
const toProduct = (row) => {
  const product = fromRow(row);
  if (product) product.price = Number(product.price);
  return product;
};

// Turns Supabase/Postgres errors into clear API errors. Client errors get a
// plain message; database internals (constraint and table names) only go into
// 500 errors, which errorHandler logs and hides in production.
const handle = (error) => {
  if (error.code === "23505") throw new ApiError(409, "A product with this name (or web address) already exists. Please choose a different name.");
  if (error.code === "23514") {
    throw new ApiError(400, "Invalid product data: price and stock cannot be negative, and category must be \"indoor\" or \"outdoor\"");
  }
  if (error.code === "23502") throw new ApiError(400, "Invalid product data: a required field is missing");
  if (error.code === "22P02") {
    throw new ApiError(400, "Invalid product data: a field has the wrong type (for example, price must be a number)");
  }
  throw new ApiError(500, `Database error: ${error.message}`);
};

// Cleans a search term so it is safe inside a PostgREST "or" filter:
// keeps letters, numbers, spaces, hyphens and apostrophes, and caps the length.
export const cleanSearchTerm = (raw) =>
  String(raw ?? "")
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);

// Lists products. With `search`, only products whose name, description or
// category contains the term (case-insensitive) are returned.
export const listProducts = async ({ search } = {}) => {
  let query = supabase.from(TABLE).select("*");

  const term = cleanSearchTerm(search);
  if (term) {
    // Quoted so spaces in the term are kept exactly.
    const pattern = `"%${term}%"`;
    query = query.or(
      `name.ilike.${pattern},description.ilike.${pattern},category.ilike.${pattern}`
    );
  }

  const { data, error } = await query.order("created_at", { ascending: true });
  if (error) handle(error);
  return data.map(toProduct);
};

export const findProductBySlug = async (slug) => {
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq("slug", String(slug).toLowerCase())
    .maybeSingle();
  if (error) handle(error);
  return toProduct(data);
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
