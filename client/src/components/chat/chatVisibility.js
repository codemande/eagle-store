// Pages where the floating chat button stays hidden. The chat can still be
// opened from a "Write to us" link there.
const HIDDEN = [
  /^\/admin(\/|$)/,
  /^\/login\/?$/,
  /^\/signup\/?$/,
  /^\/forgot-password\/?$/,
  /^\/reset-password(\/|$)/,
  /^\/checkout\/pay(\/|$)/,
];

export const hideChatLauncher = (pathname) => HIDDEN.some((re) => re.test(pathname));
