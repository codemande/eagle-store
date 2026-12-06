// Options for the accessToken and refreshToken cookies.
// In development the client (localhost:5173) and API (localhost:4100) run over
// plain http, so the cookies cannot be "secure" or some browsers drop them.
// In production the client (Vercel) and API live on different sites, so the
// cookies must be secure and SameSite=None to be sent with API requests.
const isProduction = process.env.NODE_ENV === "production";

export const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/",
};

// Keep the cookies across browser restarts for as long as the refresh token
// lives (REFRESH_TOKEN_EXPIRY, 10 days by default). The tokens inside still
// expire on their own schedule.
export const loginCookieOptions = {
  ...cookieOptions,
  maxAge: 10 * 24 * 60 * 60 * 1000,
};
