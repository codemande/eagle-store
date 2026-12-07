// The real API on an in-memory database, for the browser smoke test
// (client/e2e). Run with `npm run e2e:server`; nothing touches Supabase,
// Stripe or Brevo. Settings come from tests/helpers/register.js.
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { db, createTable } from "./helpers/supabase-mock.js";

const PORT = Number(process.env.E2E_API_PORT || 4101);
process.env.CLIENT_URL = process.env.E2E_CLIENT_URL || "http://localhost:5174";

for (const t of ["orders", "order_items", "reviews", "wishlist_items", "contact_messages", "contact_replies"]) createTable(t);

const E2E_SHOPPER = { email: "shopper@example.com", password: "password-123" };

db.users.push({
  id: crypto.randomUUID(),
  fullname: "Test Shopper",
  email: E2E_SHOPPER.email,
  phone: "+15550100100",
  password_hash: await bcrypt.hash(E2E_SHOPPER.password, 4),
  role: "user",
  is_email_verified: true,
  refresh_token: null,
});

const now = Date.now();
const product = (n, fields) => ({
  id: crypto.randomUUID(),
  description: "A healthy plant, ready for a new home.",
  image: "/images/products/house-plant.jpg",
  category: "indoor",
  stock: 10,
  is_featured: false,
  track_stock: true,
  created_at: new Date(now + n * 1000).toISOString(),
  ...fields,
});
db.products.push(
  product(1, { name: "Snake Plant", slug: "snake-plant", price: 25, is_featured: true }),
  product(2, { name: "Desert Rose", slug: "desert-rose", price: 40, category: "outdoor", image: "/images/products/dessert-bloom.jpg" }),
);

const { default: app } = await import("../src/app.js");
app.listen(PORT, () => {
  console.log(`E2E mock API running at http://localhost:${PORT}`);
});
