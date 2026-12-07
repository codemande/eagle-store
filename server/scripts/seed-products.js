// Seeds the catalogue: npm run seed (idempotent, upserts by slug).
// created_at preserves the order the home page relies on
// (first 3 = Popular, last 3 = Trending).
import dotenv from "dotenv";

dotenv.config({ path: "./.env", quiet: true });

const { supabase } = await import("../src/db/supabase.js");

const products = [
  { name: "Zen Bamboo Grove",    slug: "zen-bamboo-grove",    description: "Indoor Plants", price: 90,  image: "/images/products/product-01.jpg",    created_at: "2025-10-06T03:38:20.503Z" },
  { name: "Starlight Succulent", slug: "starlight-succulent", description: "Indoor Plant",  price: 95,  image: "/images/products/product-02.jpg",    created_at: "2025-10-06T03:38:20.509Z" },
  { name: "Silver Mist",         slug: "silver-mist",         description: "Indoor Plant",  price: 92,  image: "/images/products/product-03.jpg",    created_at: "2025-10-06T03:38:20.510Z" },
  { name: "Dessert Bloom",       slug: "dessert-bloom",       description: "Indoor Plant",  price: 70,  image: "/images/products/product-05.jpg",    created_at: "2025-10-06T03:38:20.511Z" },
  { name: "Tropical Breeze",     slug: "tropical-breeze",     description: "Indoor Plant",  price: 92,  image: "/images/products/product-04.jpg",    created_at: "2025-10-06T03:38:20.512Z" },
  { name: "Golden Glow",         slug: "golden-glow",         description: "Indoor Plant",  price: 85,  image: "/images/products/dessert-bloom.jpg", created_at: "2025-10-06T03:38:20.513Z" },
  { name: "Succulents",          slug: "succulents",          description: "Indoor Plant",  price: 112, image: "/images/products/succulents.jpg",    created_at: "2025-10-06T03:38:20.514Z" },
].map((p) => ({ ...p, category: "indoor", stock: 0, is_featured: false }));

// Placeholder rows from earlier seeds, removed on each run.
const OLD_SAMPLE_SLUGS = ["evergreen-fern"];

const { error: deleteError } = await supabase
  .from("products")
  .delete()
  .in("slug", OLD_SAMPLE_SLUGS);

if (deleteError) {
  console.error("❌ Could not remove old sample products:", deleteError.message);
  process.exit(1);
}

const { data, error } = await supabase
  .from("products")
  .upsert(products, { onConflict: "slug" })
  .select("slug");

if (error) {
  console.error("❌ Seeding failed:", error.message);
  process.exit(1);
}

console.log(`✅ Loaded ${data.length} products: ${data.map((p) => p.slug).join(", ")}`);
