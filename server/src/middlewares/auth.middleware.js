import { findUserById, passwordVersion, toPublicUser } from "../models/user.models.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import jwt from "jsonwebtoken";
import {
  DEMO_READ_ONLY_CODE,
  DEMO_READ_ONLY_MESSAGE,
  isDemoEnabled,
  isDemoUser,
  isReadRequest,
} from "../utils/demo.js";

// `code` lets the client show the demo-mode toast.
export const demoReadOnlyError = () => {
  const error = new ApiError(403, DEMO_READ_ONLY_MESSAGE);
  error.code = DEMO_READ_ONLY_CODE;
  return error;
};


export const verifyJWT = asyncHandler(async(req, res, next) => {
  // Cookie-based auth only (no Authorization header).
  const token = req.cookies?.accessToken;

  if(!token){
    throw new ApiError(401, "Unauthorized request")
  }

  let decodedToken;
  try {
    decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
  } catch (error) {
    throw new ApiError(401, "Invalid access token");
  }

  const user = await findUserById(decodedToken?._id);

  if(!user){
    throw new ApiError(401, "Invalid access token");
  }

  // Issued before the last password change: sign this device out. Tokens
  // from older versions have no pv and are accepted until they expire.
  if (decodedToken.pv && decodedToken.pv !== passwordVersion(user)) {
    throw new ApiError(401, "Your password was changed. Please log in again.");
  }

  // Demo admin: sessions end as soon as ENABLE_DEMO_ADMIN is off, and every
  // non-read request on any authenticated route is rejected here.
  if (isDemoUser(user)) {
    if (!isDemoEnabled()) {
      throw new ApiError(401, "The admin demo is switched off");
    }
    if (!isReadRequest(req)) {
      throw demoReadOnlyError();
    }
  }

  req.user = toPublicUser(user);
  next();
})

// Use after verifyJWT. The role comes from the database on each request, so
// changes apply immediately. The demo admin may only read (also enforced in
// verifyJWT).
export const verifyAdmin = (req, res, next) => {
  if (req.user?.role === "admin") return next();
  if (isDemoUser(req.user)) {
    return isReadRequest(req) ? next() : next(demoReadOnlyError());
  }
  return next(new ApiError(403, "Only admins can do this"));
};

// Use after verifyJWT, for pages the demo admin must not see at all (user
// accounts). Unlike verifyAdmin, the demo admin is refused even for reads.
export const verifyFullAdmin = (req, res, next) =>
  req.user?.role === "admin" ? next() : next(new ApiError(403, "Only admins can do this"));

// For public routes that do more for a logged-in visitor (the contact form
// links the message to the account). Never rejects: a missing or bad token
// just means "not logged in". The demo admin counts as not logged in.
export const optionalUser = async (req, res, next) => {
  const token = req.cookies?.accessToken;
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    const user = await findUserById(decoded?._id);
    const stale = decoded.pv && user && decoded.pv !== passwordVersion(user);
    if (user && !stale && !isDemoUser(user)) req.user = toPublicUser(user);
  } catch {
    // Treat as logged out.
  }
  next();
};
