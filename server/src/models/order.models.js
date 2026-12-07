import { supabase, fromRow, isInvalidId } from "../db/supabase.js";
import { ApiError } from "../utils/api-error.js";
import { CURRENCY, toCents, fromCents } from "../utils/payments.js";
import { sendOrderConfirmation } from "../utils/order-emails.js";

// Order statuses, in the order an order normally moves through them.
export const ORDER_STATUSES = ["pending", "paid", "shipped", "delivered", "cancelled"];

const fail = (error, message = "Database error") => {
  if (error?.code === "42703" || error?.code === "PGRST204") {
    throw new ApiError(
      500,
      `${message}: the orders table is missing the payment columns. ` +
      "Run supabase/add-order-payment-columns.sql in the Supabase SQL Editor."
    );
  }
  throw new ApiError(500, `${message}: ${error.message}`);
};

// numeric columns can come back as strings; the API always sends numbers.
const toItem = (row) => {
  const item = fromRow(row);
  item.unitPrice = Number(item.unitPrice);
  item.lineTotal = fromCents(toCents(item.unitPrice) * item.quantity);
  return item;
};

const toOrder = (row, items = []) => {
  if (!row) return null;
  const order = fromRow(row);
  order.subtotal = Number(order.subtotal);
  order.shippingFee = Number(order.shippingFee);
  order.total = Number(order.total);
  // Short, friendly order number for people, e.g. "A1B2C3D4".
  order.orderNumber = String(order.id).slice(0, 8).toUpperCase();
  order.items = items.map(toItem);
  return order;
};

const loadItems = async (orderIds) => {
  if (orderIds.length === 0) return [];
  const { data, error } = await supabase
    .from("order_items")
    .select("*")
    .in("order_id", orderIds)
    .order("created_at", { ascending: true });
  if (error) fail(error, "Could not load order items");
  return data;
};

const withItems = async (rows) => {
  const items = await loadItems(rows.map((r) => r.id));
  return rows.map((row) => toOrder(row, items.filter((i) => i.order_id === row.id)));
};

// Builds the order lines from the products table. The browser only says
// WHICH products and HOW MANY; names and prices always come from the database.
export const priceCart = async (cartItems) => {
  // Merge duplicate lines for the same product.
  const quantities = new Map();
  for (const { productId, quantity } of cartItems) {
    quantities.set(productId, (quantities.get(productId) || 0) + quantity);
  }
  const ids = [...quantities.keys()];

  const { data: products, error } = await supabase
    .from("products")
    // "*" rather than a column list, so checkout keeps working on databases
    // that don't have the track_stock column yet (shop-features.sql).
    .select("*")
    .in("id", ids);
  if (error) {
    if (isInvalidId(error)) throw new ApiError(400, "Your cart has an item that is not a valid product");
    fail(error, "Could not load products");
  }

  const missing = ids.filter((id) => !products.some((p) => p.id === id));
  if (missing.length > 0) {
    throw new ApiError(
      409,
      "Some items in your cart are no longer available. Please remove them and try again.",
      missing.map((productId) => ({ productId }))
    );
  }

  // Stock is only checked for products with stock tracking switched on.
  const short = [];
  for (const id of ids) {
    const product = products.find((p) => p.id === id);
    const stock = Number(product.stock) || 0;
    if (product.track_stock && quantities.get(id) > stock) {
      short.push({ productId: id, name: product.name, available: stock });
    }
  }
  if (short.length > 0) {
    const first = short[0];
    throw new ApiError(
      409,
      first.available === 0
        ? `Sorry, ${first.name} is out of stock. Please remove it from your cart.`
        : `Sorry, only ${first.available} ${first.name} left. Please lower the quantity in your cart.`,
      short
    );
  }

  const lines = ids.map((id) => {
    const product = products.find((p) => p.id === id);
    const quantity = Math.min(quantities.get(id), 99);
    return {
      productId: id,
      name: product.name,
      unitCents: toCents(product.price),
      quantity,
    };
  });

  const subtotalCents = lines.reduce((sum, l) => sum + l.unitCents * l.quantity, 0);
  const shippingCents = 0; // free shipping
  return { lines, subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
};

// Saves a new "pending" order with its items. Supabase's JS client has no
// transactions, so if saving the items fails the order is removed again.
export const createOrder = async ({ userId, customer, priced }) => {
  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      user_id: userId,
      status: "pending",
      subtotal: fromCents(priced.subtotalCents),
      shipping_fee: fromCents(priced.shippingCents),
      total: fromCents(priced.totalCents),
      currency: CURRENCY,
      shipping_address: customer,
    })
    .select("*")
    .single();
  if (error) fail(error, "Could not save the order");

  const itemRows = priced.lines.map((l) => ({
    order_id: order.id,
    product_id: l.productId,
    product_name: l.name,
    unit_price: fromCents(l.unitCents),
    quantity: l.quantity,
  }));
  const { data: items, error: itemsError } = await supabase
    .from("order_items")
    .insert(itemRows)
    .select("*");
  if (itemsError) {
    await supabase.from("orders").delete().eq("id", order.id);
    fail(itemsError, "Could not save the order items");
  }

  return toOrder(order, items);
};

// Removes an order that never got going (e.g. the payment page could not be
// opened). Its items go with it (on delete cascade).
export const deleteOrder = async (id) => {
  await supabase.from("order_items").delete().eq("order_id", id);
  const { error } = await supabase.from("orders").delete().eq("id", id);
  if (error) console.error(` ❌ Could not remove unpaid order ${id}:`, error.message);
};

export const findOrderById = async (id) => {
  const { data, error } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
  if (error) {
    if (isInvalidId(error)) return null;
    fail(error, "Could not load the order");
  }
  if (!data) return null;
  const [order] = await withItems([data]);
  return order;
};

export const listOrdersForUser = async (userId) => {
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) fail(error, "Could not load your orders");
  return withItems(data);
};

// Admin list, newest first. Optional status filter. Adds the buyer's name/email.
export const listAllOrders = async ({ status } = {}) => {
  let query = supabase.from("orders").select("*");
  if (status) query = query.eq("status", status);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(200);
  if (error) fail(error, "Could not load orders");

  const orders = await withItems(data);
  const userIds = [...new Set(data.map((o) => o.user_id))];
  if (userIds.length > 0) {
    const { data: users, error: usersError } = await supabase
      .from("users")
      .select("id, fullname, email")
      .in("id", userIds);
    if (usersError) fail(usersError, "Could not load customers");
    for (const order of orders) {
      const u = users.find((x) => x.id === order.userId);
      order.customer = u ? { _id: u.id, fullname: u.fullname, email: u.email } : null;
    }
  }
  return orders;
};

// Changes the status. `onlyIfStatus` makes the change conditional, so two
// confirmations at once (webhook + return page) can't both "win".
export const updateOrder = async (id, fields, { onlyIfStatus } = {}) => {
  const row = { updated_at: new Date().toISOString() };
  if (fields.status !== undefined) row.status = fields.status;
  if (fields.paymentProvider !== undefined) row.payment_provider = fields.paymentProvider;
  if (fields.paymentReference !== undefined) row.payment_reference = fields.paymentReference;
  if (fields.paidAt !== undefined) row.paid_at = fields.paidAt;

  let query = supabase.from("orders").update(row).eq("id", id);
  if (onlyIfStatus) query = query.eq("status", onlyIfStatus);
  const { data, error } = await query.select("*").maybeSingle();
  if (error) {
    if (isInvalidId(error)) return null;
    fail(error, "Could not update the order");
  }
  if (!data) return null;
  const [order] = await withItems([data]);
  return order;
};

// Lowers stock for the products in a paid order (tracked products only).
// Supabase's JS client has no "stock = stock - n", so each product is read
// and then updated only if its stock hasn't changed meanwhile (retried a few
// times). Never below 0. A failure here is logged and never blocks payment:
// the money has already been taken, and an admin can fix stock by hand.
export const reduceStockForOrder = async (order) => {
  for (const item of order.items || []) {
    if (!item.productId) continue;
    try {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const { data: product, error } = await supabase
          .from("products")
          .select("*")
          .eq("id", item.productId)
          .maybeSingle();
        if (error || !product || !product.track_stock) break;

        const current = Number(product.stock) || 0;
        const next = Math.max(0, current - item.quantity);
        const { data: changed, error: updateError } = await supabase
          .from("products")
          .update({ stock: next, updated_at: new Date().toISOString() })
          .eq("id", item.productId)
          .eq("stock", current)
          .select("id");
        if (updateError) throw updateError;
        if (changed.length > 0) break;
      }
    } catch (error) {
      console.error(` ❌ Could not update stock for product ${item.productId}:`, error.message || error);
    }
  }
};

// Marks a pending order as paid. Returns the order (already paid is fine).
// Stock goes down and the confirmation email goes out only once: when this
// call is the one that moved it to paid (webhook and return page can race).
// The email is sent in the background, so Brevo can never slow down or fail
// the payment.
export const markOrderPaid = async (id, { provider, reference }) => {
  const updated = await updateOrder(
    id,
    {
      status: "paid",
      paymentProvider: provider,
      paymentReference: reference,
      paidAt: new Date().toISOString(),
    },
    { onlyIfStatus: "pending" }
  );
  if (updated) {
    await reduceStockForOrder(updated);
    void sendOrderConfirmation(updated);
  }
  return updated || findOrderById(id);
};
