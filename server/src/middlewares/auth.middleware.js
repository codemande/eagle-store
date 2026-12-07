import { findUserById, toPublicUser } from "../models/user.models.js";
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

// The 403 every write from the read-only demo admin gets. `code` lets the
// site show its "demo mode" toast instead of a plain error.
export const demoReadOnlyError = () => {
  const error = new ApiError(403, DEMO_READ_ONLY_MESSAGE);
  error.code = DEMO_READ_ONLY_CODE;
  return error;
};


export const verifyJWT = asyncHandler(async(req, res, next) => {
  // Cookie only. Tokens are never handed to page scripts, so there is no
  // "Authorization: Bearer" header to read any more.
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

  // The shared demo admin (see utils/demo.js): turning ENABLE_DEMO_ADMIN off
  // ends its sessions at once, and it may only ever READ. This one check
  // covers every logged-in route: products, photo uploads, orders, reviews,
  // wishlist, password change, emails... nothing it sends can change data.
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

// Use after verifyJWT. Lets the request through only when the logged-in user
// has role "admin" in the users table. The role is read from the database on
// every request (verifyJWT loads the user), so making someone admin, or taking
// it away, works straight away without logging in again.
//
// The read-only demo admin may look at admin pages (GET only). Its writes
// are already refused in verifyJWT; this is a second lock on the same door.
export const verifyAdmin = (req, res, next) => {
  if (req.user?.role === "admin") return next();
  if (isDemoUser(req.user)) {
    return isReadRequest(req) ? next() : next(demoReadOnlyError());
  }
  return next(new ApiError(403, "Only admins can do this"));
};
