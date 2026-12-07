import { body, param, query } from "express-validator";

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
      .isString().withMessage("Please enter your email address")
      .trim()
      .notEmpty()
      .withMessage("Please enter your email address")
      .isEmail()
      .withMessage("Please enter a valid email address")
      .isLength({ max: 254 })
      .withMessage("Email address is too long"),
  ]
};

// The token is the 40-character code from the reset link. The new password
// must be 8 to 72 characters (bcrypt only uses the first 72 bytes).
const resetTokenParamValidator = () => {
  return [
    param("resetToken")
      .matches(/^[a-f0-9]{40}$/i)
      .withMessage("This reset link is invalid or has expired. Please ask for a new one."),
  ]
};

const userResetForgotPasswordValidator = () => {
  return[
    ...resetTokenParamValidator(),
    body("newPassword")
      .isString().withMessage("Please enter a new password")
      .notEmpty()
      .withMessage("Please enter a new password")
      .isLength({ min: 8 })
      .withMessage("Your new password must be at least 8 characters")
      .custom((value) => Buffer.byteLength(value, "utf8") <= 72)
      .withMessage("Your new password can be at most 72 characters"),
  ]
};

// Contact form. Phone is optional. "website" is a hidden spam trap.
const contactMessageValidator = () => {
  return [
    body("name")
      .isString().withMessage("Please enter your name")
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage("Name must be 2 to 100 characters"),
    body("email")
      .isString().withMessage("Please enter your email address")
      .trim()
      .isEmail()
      .withMessage("Please enter a valid email address")
      .isLength({ max: 254 })
      .withMessage("Email address is too long")
      .customSanitizer((value) => value.toLowerCase()),
    body("phone")
      .optional({ values: "falsy" })
      .isString().withMessage("Phone number must be text")
      .trim()
      .matches(/^\+?[\d\s()-]+$/)
      .withMessage("Phone number can only contain digits, spaces, +, - and brackets")
      .custom((value) => {
        const digits = value.replace(/\D/g, "").length;
        return digits >= 7 && digits <= 15;
      })
      .withMessage("Phone number must have between 7 and 15 digits"),
    body("message")
      .isString().withMessage("Please write a message")
      .trim()
      .isLength({ min: 10, max: 2000 })
      .withMessage("Your message must be 10 to 2,000 characters"),
    body("website")
      .optional()
      .isString()
      .isLength({ max: 200 }),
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

// Admin product form. On create, name and price are required; on update
// every field is optional (only the fields sent are changed).
const productValidator = ({ partial = false } = {}) => {
  const field = (name) => (partial ? body(name).optional() : body(name));
  return [
    field("name")
      .isString().withMessage("Name is required")
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage("Name must be 2 to 80 characters"),
    field("price")
      .isFloat({ min: 0, max: 100000 })
      .withMessage("Price must be a number from 0 to 100,000")
      .toFloat()
      .customSanitizer((value) => Math.round(value * 100) / 100),
    body("description")
      .optional()
      .isString().withMessage("Description must be text")
      .trim()
      .isLength({ max: 2000 })
      .withMessage("Description can be at most 2,000 characters"),
    body("category")
      .optional()
      .isIn(["indoor", "outdoor"])
      .withMessage("Category must be indoor or outdoor"),
    body("stock")
      .optional()
      .isInt({ min: 0, max: 100000 })
      .withMessage("Stock must be a whole number from 0 to 100,000")
      .toInt(),
    body("isFeatured")
      .optional()
      .isBoolean({ strict: true })
      .withMessage("Featured must be true or false"),
    body("trackStock")
      .optional()
      .isBoolean({ strict: true })
      .withMessage("Track stock must be true or false"),
    // A photo uploaded to Supabase Storage (https://...) or one of the
    // original photos in client/public (/images/...). Nothing else, so a
    // javascript: or data: address can never end up in an <img>.
    body("image")
      .optional()
      .isString().withMessage("Image must be an address")
      .trim()
      .isLength({ max: 500 })
      .withMessage("Image address is too long")
      .custom((value) => value === "" || /^https:\/\/[^\s"'<>]+$/i.test(value) || /^\/[\w./-]+$/.test(value))
      .withMessage("Image must be an uploaded photo or a path like /images/products/photo.jpg"),
    body("slug")
      .optional()
      .isString()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage("Slug must be 2 to 100 characters"),
  ];
};

// Reviews: 1 to 5 whole stars and a short text.
const reviewValidator = ({ partial = false } = {}) => {
  const field = (name) => (partial ? body(name).optional() : body(name));
  const rules = [
    field("rating")
      .isInt({ min: 1, max: 5 })
      .withMessage("Please choose a rating from 1 to 5 stars")
      .toInt(),
    field("body")
      .isString().withMessage("Please write a few words about the plant")
      .trim()
      .isLength({ min: 3, max: 1000 })
      .withMessage("Your review must be 3 to 1,000 characters"),
  ];
  if (!partial) {
    rules.unshift(body("productId").isUUID().withMessage("Product not found"));
  }
  return rules;
};

const reviewIdValidator = () => {
  return [
    param("id").isUUID().withMessage("Review not found"),
  ]
};

const productIdQueryValidator = () => {
  return [
    query("productId").isUUID().withMessage("Product not found"),
    query("page").optional().isInt({ min: 1, max: 1000 }).withMessage("Page must be a whole number").toInt(),
  ]
};

// Wishlist: one product id, or a list of them (merging a guest's wishlist
// into their account after they log in).
const wishlistAddValidator = () => {
  return [
    body("productId").isUUID().withMessage("Product not found"),
  ]
};

const wishlistMergeValidator = () => {
  return [
    body("productIds")
      .isArray({ max: 100 })
      .withMessage("productIds must be a list of at most 100 products"),
    body("productIds.*").isUUID().withMessage("A product in the list is not valid"),
  ]
};

const wishlistProductParamValidator = () => {
  return [
    param("productId").isUUID().withMessage("Product not found"),
  ]
};

const productIdValidator = () => {
  return [
    param("id").isUUID().withMessage("Product not found"),
  ]
};

export {
  contactMessageValidator,
  reviewValidator,
  reviewIdValidator,
  productIdQueryValidator,
  wishlistAddValidator,
  wishlistMergeValidator,
  wishlistProductParamValidator,
  productValidator,
  productIdValidator,
  orderCreateValidator,
  orderIdValidator,
  orderStatusValidator,
  userRegisterValidator,
  userLoginValidator,
  userChangeCurrentPasswordValidator,
  userForgotPasswordValidator,
  userResetForgotPasswordValidator,
  resetTokenParamValidator
};