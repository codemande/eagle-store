import { validationResult } from "express-validator";
import { ApiError } from "../utils/api-error.js";

// 422 with message = first error and errors = one entry per field.
export const validate = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  // First failure per field.
  const fieldErrors = result.array({ onlyFirstError: true });
  const extractedErrors = fieldErrors.map((err) => ({
    [err.path]: err.msg,
  }));

  const message = fieldErrors[0]?.msg || "Some of the information sent is not valid";

  next(new ApiError(422, message, extractedErrors));
};
