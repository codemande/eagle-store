// In-memory stand-in for server/src/db/supabase.js, used only by the tests.
// It understands the small part of the supabase-js query builder this server
// uses (select / insert / update / delete with eq, neq, gt, lt, gte, lte, is, in,
// order, limit, single, maybeSingle), so the real controllers and models run
// against it unchanged.
import crypto from "node:crypto";

// table name -> array of rows. Only tables listed here "exist"; any other
// name answers like Supabase does for a missing table (PGRST205).
export const db = {
  users: [],
  products: [],
  contact_messages: [],
};

// Unique columns per table, to mimic Postgres unique indexes (code 23505).
const UNIQUE = { users: ["email", "phone"] };

// table name -> column names that "don't exist yet", to test databases that
// haven't run a migration. Writing one answers like PostgREST (PGRST204).
export const missingColumns = {};

export const resetDb = () => {
  for (const key of Object.keys(db)) db[key] = [];
  for (const key of Object.keys(missingColumns)) delete missingColumns[key];
};

export const dropTable = (name) => {
  delete db[name];
};

export const createTable = (name) => {
  db[name] = db[name] || [];
};

const pick = (row, columns) => {
  if (!row || columns === "*" || !columns) return row ? { ...row } : row;
  const out = {};
  for (const col of columns.split(",").map((c) => c.trim()).filter(Boolean)) out[col] = row[col];
  return out;
};

class Query {
  constructor(table) {
    this.table = table;
    this.filters = [];
    this.action = "select";
    this.columns = "*";
    this.returning = false;
    this.mode = "many";
    this.limitN = null;
  }

  select(columns = "*") {
    if (this.action === "select") this.columns = columns;
    else this.returning = columns;
    return this;
  }
  insert(rows) { this.action = "insert"; this.payload = rows; return this; }
  update(values) { this.action = "update"; this.payload = values; return this; }
  delete() { this.action = "delete"; return this; }

  eq(col, val) { this.filters.push((r) => r[col] === val); return this; }
  neq(col, val) { this.filters.push((r) => r[col] !== val); return this; }
  gt(col, val) { this.filters.push((r) => r[col] != null && r[col] > val); return this; }
  lt(col, val) { this.filters.push((r) => r[col] != null && r[col] < val); return this; }
  gte(col, val) { this.filters.push((r) => r[col] != null && r[col] >= val); return this; }
  lte(col, val) { this.filters.push((r) => r[col] != null && r[col] <= val); return this; }
  is(col, val) { this.filters.push((r) => (r[col] ?? null) === val); return this; }
  in(col, vals) { this.filters.push((r) => vals.includes(r[col])); return this; }
  order() { return this; }
  limit(n) { this.limitN = n; return this; }
  range() { return this; }

  single() { this.mode = "single"; return this; }
  maybeSingle() { this.mode = "maybeSingle"; return this; }

  then(resolve, reject) {
    return Promise.resolve().then(() => this.run()).then(resolve, reject);
  }

  run() {
    const rows = db[this.table];
    if (!rows) {
      return { data: null, error: { code: "PGRST205", message: `Could not find the table 'public.${this.table}'` } };
    }
    if (this.action === "insert" || this.action === "update") {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload];
      const missing = (missingColumns[this.table] || []).find((col) => list.some((v) => col in v));
      if (missing) {
        return { data: null, error: { code: "PGRST204", message: `Could not find the '${missing}' column of '${this.table}' in the schema cache` } };
      }
    }
    const matches = rows.filter((r) => this.filters.every((f) => f(r)));
    let result;

    if (this.action === "insert") {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload];
      const created = [];
      for (const values of list) {
        for (const col of UNIQUE[this.table] || []) {
          if (values[col] != null && rows.some((r) => r[col] === values[col])) {
            return { data: null, error: { code: "23505", message: `duplicate key value (${col})` } };
          }
        }
        const now = new Date().toISOString();
        const row = { id: crypto.randomUUID(), created_at: now, updated_at: now, ...values };
        rows.push(row);
        created.push(row);
      }
      result = created;
      if (this.returning === false) return { data: null, error: null };
      result = result.map((r) => pick(r, this.returning));
    } else if (this.action === "update") {
      for (const col of UNIQUE[this.table] || []) {
        const value = this.payload[col];
        if (value != null && rows.some((r) => r[col] === value && !matches.includes(r))) {
          return { data: null, error: { code: "23505", message: `duplicate key value (${col})` } };
        }
      }
      for (const r of matches) Object.assign(r, this.payload);
      if (this.returning === false) return { data: null, error: null };
      result = matches.map((r) => pick(r, this.returning));
    } else if (this.action === "delete") {
      db[this.table] = rows.filter((r) => !matches.includes(r));
      result = matches;
    } else {
      result = matches.map((r) => pick(r, this.columns));
      if (this.limitN != null) result = result.slice(0, this.limitN);
    }

    if (this.mode === "single") {
      if (result.length !== 1) return { data: null, error: { code: "PGRST116", message: "not exactly one row" } };
      return { data: result[0], error: null };
    }
    if (this.mode === "maybeSingle") {
      if (result.length > 1) return { data: null, error: { code: "PGRST116", message: "more than one row" } };
      return { data: result[0] ?? null, error: null };
    }
    return { data: result, error: null };
  }
}

export const supabase = {
  from: (table) => new Query(table),
};

// Same helpers as the real module.
const toCamel = (key) => key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
export const fromRow = (row) => {
  if (!row) return null;
  const out = { _id: row.id };
  for (const [key, value] of Object.entries(row)) out[toCamel(key)] = value;
  return out;
};
export const isInvalidId = (error) => error?.code === "22P02";
export const resolveSupabaseUrl = (raw) => raw;
