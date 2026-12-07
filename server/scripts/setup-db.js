// Creates the tables from supabase/schema.sql by connecting to the database
// directly, so you don't need the Supabase SQL Editor.
//
//   npm run db:setup            create or update the schema (safe to re-run)
//   npm run db:setup -- --check only report what exists, change nothing
//
// Needs DATABASE_URL in server/.env: the Session pooler connection string from
// the Supabase dashboard's Connect dialog. Only this script uses it; the API
// server never does. It contains your database password, so keep it out of git.
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";

dotenv.config({ path: "./.env", quiet: true });

const checkOnly = process.argv.includes("--check");
const here = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.resolve(here, "../../supabase/schema.sql");
const TABLES = ["users", "products", "orders", "order_items", "reviews", "wishlist_items", "contact_messages"];

const fail = (message) => {
  console.error(`❌ ${message}`);
  process.exit(1);
};

const isConnString = (v) => /^postgres(ql)?:\/\//i.test(String(v || "").trim());
const raw = [process.env.DATABASE_URL, process.env.SUPABASE_URL].find(isConnString);

if (!raw) {
  fail(
    "DATABASE_URL is not set in server/.env.\n" +
    "   In the Supabase dashboard click Connect (top of the page), choose the\n" +
    "   Session pooler connection string, replace [YOUR-PASSWORD] with your database\n" +
    "   password, and paste it into server/.env as DATABASE_URL=..."
  );
}

// pg treats sslmode in the URL as "verify the certificate", which fails with
// Supabase's certificate chain. Drop it and ask for TLS explicitly instead.
const url = new URL(raw.trim().replace(/^["']|["']$/g, ""));
url.searchParams.delete("sslmode");
const host = url.hostname;

if (url.password.includes("YOUR-PASSWORD")) {
  fail("DATABASE_URL still contains [YOUR-PASSWORD]. Replace it with your database password.");
}

const client = new pg.Client({
  connectionString: url.toString(),
  ssl: ["localhost", "127.0.0.1", "::1"].includes(host) ? false : { rejectUnauthorized: false },
  connectionTimeoutMillis: 15000,
});

const explain = (error) => {
  if (["ENOTFOUND", "ENETUNREACH", "EHOSTUNREACH", "ETIMEDOUT", "EADDRNOTAVAIL"].includes(error.code)) {
    if (/^db\..*\.supabase\.co$/i.test(host)) {
      return (
        "Could not reach the database. The Direct connection string only works over IPv6,\n" +
        "   which many home networks lack. In the Connect dialog pick Session pooler instead\n" +
        "   (host ends in pooler.supabase.com) and put that string in DATABASE_URL."
      );
    }
    return "Could not reach the database. Check your internet connection and that the project is not paused.";
  }
  if (error.code === "28P01") return "Wrong database password in DATABASE_URL (Project Settings > Database lets you reset it).";
  if (/tenant or user not found/i.test(error.message)) {
    return "The pooler did not recognise the user. With the pooler, the user must be postgres.<project-ref>; copy the string again from the Connect dialog.";
  }
  return error.message;
};

const report = async () => {
  const { rows } = await client.query(
    `select t.name,
            to_regclass('public.' || t.name) is not null as exists,
            case when to_regclass('public.' || t.name) is null then false
                 else has_table_privilege('service_role', 'public.' || t.name, 'select, insert, update, delete')
            end as server_access
       from unnest($1::text[]) as t(name)`,
    [TABLES]
  );
  for (const r of rows) {
    const state = !r.exists ? "missing" : r.server_access ? "ok" : "exists, but the server key has no access";
    console.log(`   ${r.name.padEnd(17)} ${state}`);
  }
  return rows.every((r) => r.exists && r.server_access);
};

try {
  await client.connect();
} catch (error) {
  fail(explain(error));
}

try {
  if (!checkOnly) {
    const sql = fs.readFileSync(schemaPath, "utf8");
    await client.query(sql); // the file is many statements; pg runs them in order
    console.log("✅ Ran supabase/schema.sql");
  }
  console.log(checkOnly ? "Tables (check only, nothing changed):" : "Tables now:");
  const ready = await report();
  if (ready) {
    console.log("✅ Database is ready. Next: npm run seed");
  } else {
    console.log(checkOnly ? "➡️  Run npm run db:setup to fix this." : "❌ Something is still missing; see above.");
    process.exitCode = 1;
  }
} catch (error) {
  console.error(`❌ ${explain(error)}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
