// Seeds the products table. Run from the server folder: npm run seed
// Safe to run more than once: rows are upserted by slug.
import dotenv from "dotenv";

dotenv.config({ path: "./.env" });

const { supabase } = await import("../src/db/supabase.js");

// Image paths point at files in client/public/images/products,
// so they load from the client's own origin.
const products = [
  { name: "Zen Bamboo Grove",    description: "Calm, upright bamboo that thrives in bright indirect light.", price: 90,  image: "/images/products/product-01.jpg",    category: "indoor",  stock: 25, is_featured: true },
  { name: "Starlight Succulent", description: "A compact succulent that needs water only every two weeks.",  price: 95,  image: "/images/products/product-02.jpg",    category: "indoor",  stock: 30, is_featured: true },
  { name: "Silver Mist",         description: "Soft silver foliage for shelves and desks.",                  price: 92,  image: "/images/products/product-03.jpg",    category: "indoor",  stock: 18, is_featured: false },
  { name: "Dessert Bloom",       description: "A sun-loving bloomer for patios and balconies.",             price: 70,  image: "/images/products/dessert-bloom.jpg", category: "outdoor", stock: 20, is_featured: true },
  { name: "Tropical Breeze",     description: "Broad tropical leaves that brighten any room.",              price: 92,  image: "/images/products/product-04.jpg",    category: "indoor",  stock: 15, is_featured: false },
  { name: "Golden Glow",         description: "Hardy golden-leaved shrub for garden borders.",              price: 85,  image: "/images/products/product-05.jpg",    category: "outdoor", stock: 12, is_featured: false },
  { name: "Succulents",          description: "A mixed set of easy-care succulents.",                       price: 112, image: "/images/products/succulents.jpg",    category: "indoor",  stock: 40, is_featured: true },
  { name: "Evergreen Fern",      description: "Lush fern that loves humidity and shade.",                    price: 78,  image: "/images/products/product-06.jpg",    category: "outdoor", stock: 22, is_featured: false },
].map((p) => ({ ...p, slug: p.name.toLowerCase().trim().replace(/\s+/g, "-") }));

const { data, error } = await supabase
  .from("products")
  .upsert(products, { onConflict: "slug" })
  .select("slug");

if (error) {
  console.error("❌ Seeding failed:", error.message);
  process.exit(1);
}

console.log(`✅ Seeded ${data.length} products: ${data.map((p) => p.slug).join(", ")}`);
