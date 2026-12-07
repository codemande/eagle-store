// Production: Secure + SameSite=None (client and API on different sites).
// Development: plain http, so not Secure.
const isProduction = process.env.NODE_ENV === "production";

export const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/",
};

// Persist for the refresh token lifetime; the JWTs still expire on their own.
export const loginCookieOptions = {
  ...cookieOptions,
  maxAge: 10 * 24 * 60 * 60 * 1000,
};
