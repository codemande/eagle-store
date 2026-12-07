import { supabase, fromRow, isInvalidId } from "../db/supabase.js";
import { ApiError } from "../utils/api-error.js";
import { CURRENCY, toCents, fromCents } from "../utils/payments.js";
import { sendOrderConfirmation } from "../utils/order-emails.js";

// In lifecycle order.
export const ORDER_STATUSES = ["pending", "paid", "shipped", "delivered", "cancelled"];

// Order tracker dates (supabase/profile-and-tracking.sql).
const TRACKING_COLUMNS = {
  shippedAt: "shipped_at",
  deliveredAt: "delivered_at",
  cancelledAt: "cancelled_at",
};

let warnedMissingTracking = false;
const warnMissingTracking = () => {
  if (warnedMissingTracking) return;
  warnedMissingTracking = true;
  console.warn(
    " ⚠️  orders.shipped_at / delivered_at / cancelled_at are missing, so the order " +
    "tracker shows no dates for new changes. Run supabase/profile-and-tracking.sql in the Supabase SQL Editor."
  );
};

// Tracker dates to store when an order moves to `status`. Moving back
// (e.g. delivered -> shipped) clears the later dates so the tracker stays true.
export const trackingFieldsFor = (status, now = new Date().toISOString()) => {
  switch (status) {
    case "shipped":
      return { shippedAt: now, deliveredAt: null, cancelledAt: null };
    case "delivered":
      return { deliveredAt: now, cancelledAt: null };
    case "cancelled":
      return { cancelledAt: now };
    default: // pending, paid
      return { shippedAt: null, deliveredAt: null, cancelledAt: null };
  }
};

const isMissingColumn = (error) => error?.code === "42703" || error?.code === "PGRST204";

const fail = (error, message = "Database error") => {
  if (isMissingColumn(error)) {
    throw new ApiError(
      500,
      `${message}: the orders table is missing a column. ` +
      "Run supabase/add-order-payment-columns.sql and supabase/profile-and-tracking.sql in the Supabase SQL Editor."
    );
  }
  throw new ApiError(500, `${message}: ${error.message}`);
};

// Postgres numeric columns may arrive as strings.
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

// Names and prices always come from the database, never the client.
export const priceCart = async (cartItems) => {
  const quantities = new Map();
  for (const { productId, quantity } of cartItems) {
    quantities.set(productId, (quantities.get(productId) || 0) + quantity);
  }
  const ids = [...quantities.keys()];

  const { data: products, error } = await supabase
    .from("products")
    // Select * so databases without track_stock (pre shop-features.sql) still work.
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
  const shippingCents = 0;
  return { lines, subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
};

// supabase-js has no transactions: roll back the order if inserting items fails.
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

// Items are removed by ON DELETE CASCADE.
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


export const listAllOrders = async ({ status } = {}) => {
  let query = supabase.from("orders").select("*");
  if (status) query = query.eq("status", status);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(200);
  if (error) fail(error, "Could not load orders");

  const orders = await withItems(data);
  // user_id is null for orders whose account was deleted.
  const userIds = [...new Set(data.map((o) => o.user_id).filter(Boolean))];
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

// `onlyIfStatus` makes the update conditional so concurrent confirmations
// (webhook and return page) can't both win.
export const updateOrder = async (id, fields, { onlyIfStatus } = {}) => {
  const row = { updated_at: new Date().toISOString() };
  if (fields.status !== undefined) row.status = fields.status;
  if (fields.paymentProvider !== undefined) row.payment_provider = fields.paymentProvider;
  if (fields.paymentReference !== undefined) row.payment_reference = fields.paymentReference;
  if (fields.paidAt !== undefined) row.paid_at = fields.paidAt;
  for (const [key, column] of Object.entries(TRACKING_COLUMNS)) {
    if (fields[key] !== undefined) row[column] = fields[key];
  }

  const run = (values) => {
    let query = supabase.from("orders").update(values).eq("id", id);
    if (onlyIfStatus) query = query.eq("status", onlyIfStatus);
    return query.select("*").maybeSingle();
  };
  let { data, error } = await run(row);

  // Database without supabase/profile-and-tracking.sql: save the status
  // without the tracker dates rather than fail.
  const tracking = Object.values(TRACKING_COLUMNS).filter((c) => c in row);
  if (error && isMissingColumn(error) && tracking.length > 0) {
    warnMissingTracking();
    for (const column of tracking) delete row[column];
    ({ data, error } = await run(row));
  }
  if (error) {
    if (isInvalidId(error)) return null;
    fail(error, "Could not update the order");
  }
  if (!data) return null;
  const [order] = await withItems([data]);
  return order;
};

// supabase-js can't do `stock = stock - n`, so this uses optimistic updates
// with retries. Never blocks payment: failures are logged for manual fixing.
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

// Idempotent. Stock and the confirmation email are handled only by the call
// that actually moved the order to paid; the email is sent in the background.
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
