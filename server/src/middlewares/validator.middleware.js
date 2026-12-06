import { validationResult } from "express-validator";
import { ApiError } from "../utils/api-error.js";

// Runs after the express-validator rules in validators/index.js. If any rule
// failed, answers 422 with:
//   message: the first problem, e.g. "Email is invalid" (ready to show a user)
//   errors:  every problem, one per field, e.g. [{ email: "Email is invalid" }]
export const validate = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  // One message per field (the first rule that failed for it).
  const fieldErrors = result.array({ onlyFirstError: true });
  const extractedErrors = fieldErrors.map((err) => ({
    [err.path]: err.msg,
  }));

  const message = fieldErrors[0]?.msg || "Some of the information sent is not valid";

  next(new ApiError(422, message, extractedErrors));
};
