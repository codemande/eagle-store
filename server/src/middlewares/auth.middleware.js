import { findUserById, toPublicUser } from "../models/user.models.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import jwt from "jsonwebtoken";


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

  req.user = toPublicUser(user);
  next();
})

// Use after verifyJWT. Lets the request through only when the logged-in user
// has role "admin" in the users table. The role is read from the database on
// every request (verifyJWT loads the user), so making someone admin, or taking
// it away, works straight away without logging in again.
export const verifyAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return next(new ApiError(403, "Only admins can do this"));
  }
  next();
};
