// In-memory stand-in for server/src/db/supabase.js, used only by the tests.
// It understands the small part of the supabase-js query builder this server
// uses (select / insert / update / delete with eq, neq, gt, lt, gte, lte, is, in,
// not, ilike, or, order, range, limit, single, maybeSingle, and count/head),
// so the real controllers and models run against it unchanged.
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

// table name -> (values) => truthy when a CHECK constraint should fail, to
// mimic an older schema. Answers like Postgres (23514).
export const checks = {};

export const resetDb = () => {
  for (const key of Object.keys(db)) db[key] = [];
  for (const key of Object.keys(missingColumns)) delete missingColumns[key];
  for (const key of Object.keys(checks)) delete checks[key];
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

// SQL ILIKE with % wildcards.
const likeMatch = (value, pattern) => {
  if (value == null) return false;
  const re = new RegExp(
    "^" + String(pattern).split("%").map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$",
    "is"
  );
  return re.test(String(value));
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
    this.rangeFrom = null;
    this.rangeTo = null;
    this.sorts = [];
    this.countMode = null;
    this.head = false;
  }

  select(columns = "*", { count, head } = {}) {
    if (this.action === "select") {
      this.columns = columns;
      this.countMode = count || null;
      this.head = !!head;
    } else this.returning = columns;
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
  ilike(col, pattern) { this.filters.push((r) => likeMatch(r[col], pattern)); return this; }
  // Only the forms this server uses: not(col, "is", null).
  not(col, op, val) {
    if (op !== "is") throw new Error(`mock: not(${op}) is not supported`);
    this.filters.push((r) => (r[col] ?? null) !== val);
    return this;
  }
  // "a.ilike.x,b.eq.y" with optional double quotes around values.
  or(expression) {
    const parts = expression.match(/(?:[^,"]|"[^"]*")+/g) || [];
    const tests = parts.map((part) => {
      const [col, op, ...rest] = part.split(".");
      const value = rest.join(".").replace(/^"|"$/g, "");
      if (op === "ilike") return (r) => likeMatch(r[col], value);
      if (op === "eq") return (r) => String(r[col]) === value;
      throw new Error(`mock: or(${op}) is not supported`);
    });
    this.filters.push((r) => tests.some((t) => t(r)));
    return this;
  }
  order(col, { ascending = true } = {}) { this.sorts.push({ col, ascending }); return this; }
  limit(n) { this.limitN = n; return this; }
  range(from, to) { this.rangeFrom = from; this.rangeTo = to; return this; }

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
      if (checks[this.table] && list.some((v) => checks[this.table](v))) {
        return { data: null, error: { code: "23514", message: `new row for relation "${this.table}" violates check constraint` } };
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
      let sorted = matches;
      if (this.sorts.length > 0) {
        sorted = [...matches].sort((a, b) => {
          for (const { col, ascending } of this.sorts) {
            if (a[col] === b[col]) continue;
            const less = a[col] == null ? true : b[col] == null ? false : a[col] < b[col];
            return (less ? -1 : 1) * (ascending ? 1 : -1);
          }
          return 0;
        });
      }
      result = sorted.map((r) => pick(r, this.columns));
      if (this.rangeFrom != null) result = result.slice(this.rangeFrom, this.rangeTo + 1);
      if (this.limitN != null) result = result.slice(0, this.limitN);
      if (this.countMode) {
        return { data: this.head ? null : result, count: matches.length, error: null };
      }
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
