import { body, param } from "express-validator";

const userRegisterValidator = () => {
  return [
    body("email")
      .trim()
      .notEmpty()
      .withMessage("Email is required")
      .isEmail()
      .withMessage("Email is invalid"),

    body("fullname")
      .trim()
      .notEmpty()
      .withMessage("Fullname is required")
      .isLength({ min: 3 })
      .withMessage("Fullname must be at least 3 characters"),

     body("phone")
      .trim()
      .notEmpty()
      .withMessage("Phone number is required")
      .customSanitizer((value) => value.replace(/[^\d+]/g, "")) 
      .matches(/^\+?[1-9]\d{7,14}$/)
      .withMessage("Phone number must be valid (international format)"),

    body("password")
      .trim()
      .notEmpty()
      .withMessage("Password is required")
  ]
};

const userLoginValidator = () => {
  return [
    body("email")
      .isEmail()
      .withMessage("Email is invalid")
      .notEmpty()
      .withMessage("Email is required"),
    body("password")
      .notEmpty()
      .withMessage("Password is Required")
  ]
};

const userChangeCurrentPasswordValidator = () => {
  return[
    body("oldPassword")
      .notEmpty()
      .withMessage("Old Password is required"),
    body("newPassword")
    .notEmpty()
    .withMessage("New password is required"),
  ]
};

const userForgotPasswordValidator = () => {
  return[
    body("email")
      .notEmpty()
      .withMessage("Email is required")
      .isEmail()
      .withMessage("Email is invalid"),
  ]
};

const userResetForgotPasswordValidator = () => {
  return[
    body("newPassword")
      .notEmpty()
      .withMessage("Password is required"),
  ]
};

// Checkout. The browser sends only product ids and quantities; the server
// looks up names and prices itself (see models/order.models.js).
const orderCreateValidator = () => {
  return [
    body("items")
      .isArray({ min: 1, max: 50 })
      .withMessage("Your cart is empty"),
    body("items.*.productId")
      .isUUID()
      .withMessage("Your cart has an item that is not a valid product"),
    body("items.*.quantity")
      .isInt({ min: 1, max: 99 })
      .withMessage("Each quantity must be a whole number from 1 to 99")
      .toInt(),

    body("customer.name")
      .isString().withMessage("Please enter your full name")
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage("Name must be 2 to 100 characters"),
    body("customer.email")
      .isString().withMessage("Please enter your email address")
      .trim()
      .isEmail()
      .withMessage("Please enter a valid email address")
      .isLength({ max: 254 })
      .withMessage("Email address is too long")
      .customSanitizer((value) => value.toLowerCase()),
    body("customer.phone")
      .isString().withMessage("Please enter your phone number")
      .trim()
      .matches(/^\+?[\d\s()-]+$/)
      .withMessage("Phone number can only contain digits, spaces, +, - and brackets")
      .custom((value) => {
        const digits = value.replace(/\D/g, "").length;
        return digits >= 7 && digits <= 15;
      })
      .withMessage("Phone number must have between 7 and 15 digits"),
    body("customer.address")
      .isString().withMessage("Please enter your shipping address")
      .trim()
      .isLength({ min: 10, max: 300 })
      .withMessage("Please enter your full shipping address (10 to 300 characters)"),
  ]
};

const orderIdValidator = () => {
  return [
    param("id").isUUID().withMessage("Order not found"),
  ]
};

const orderStatusValidator = (statuses) => {
  return [
    body("status")
      .isIn(statuses)
      .withMessage(`Status must be one of: ${statuses.join(", ")}`),
  ]
};

export {
  orderCreateValidator,
  orderIdValidator,
  orderStatusValidator,
  userRegisterValidator,
  userLoginValidator,
  userChangeCurrentPasswordValidator,
  userForgotPasswordValidator,
  userResetForgotPasswordValidator
};