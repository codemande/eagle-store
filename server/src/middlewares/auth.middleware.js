import { findUserById, toPublicUser } from "../models/user.models.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import jwt from "jsonwebtoken";


export const verifyJWT = asyncHandler(async(req, res, next) => {
  const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ", "");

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
