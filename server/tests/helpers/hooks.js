// Module loader hook: whenever the server imports src/db/supabase.js, hand it
// the in-memory mock instead, so tests never touch a real database.
const MOCK = new URL("./supabase-mock.js", import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
  const result = await nextResolve(specifier, context);
  if (result.url.endsWith("/src/db/supabase.js")) {
    return { ...result, url: MOCK };
  }
  return result;
}
