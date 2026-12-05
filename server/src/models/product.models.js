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

export const slugify = (name) => String(name).toLowerCase().trim().replace(/\s+/g, "-");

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

const handle = (error) => {
  if (error.code === "23505") throw new ApiError(409, "A product with this slug already exists");
  if (error.code === "23514") throw new ApiError(400, `Invalid product data: ${error.message}`);
  throw new ApiError(500, `Database error: ${error.message}`);
};

export const listProducts = async () => {
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("created_at", { ascending: true });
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

export const createProduct = async (fields) => {
  const row = toColumns({ ...fields, slug: fields.slug || slugify(fields.name) });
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
    .select("id")
    .maybeSingle();
  if (error) {
    if (isInvalidId(error)) return null;
    handle(error);
  }
  return data;
};
