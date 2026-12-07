import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { supabase, fromRow, isInvalidId } from "../db/supabase.js";
import { ApiError } from "../utils/api-error.js";

const TABLE = "users";

// Safe to send to the client (no password or tokens).
const PUBLIC_COLUMNS =
  "id, email, fullname, phone, role, is_email_verified, created_at, updated_at";

const COLUMN_MAP = {
  email: "email",
  fullname: "fullname",
  phone: "phone",
  password: "password_hash",
  role: "role",
  isEmailVerified: "is_email_verified",
  refreshToken: "refresh_token",
  forgotPasswordToken: "forgot_password_token",
  forgotPasswordExpiry: "forgot_password_expiry",
  emailVerificationToken: "email_verification_token",
  emailVerificationExpiry: "email_verification_expiry",
};

const toColumns = async (fields) => {
  const row = {};
  for (const [key, value] of Object.entries(fields)) {
    const column = COLUMN_MAP[key];
    if (!column) continue;
    if (key === "password") {
      row[column] = await bcrypt.hash(value, 10);
    } else if (key === "email" && typeof value === "string") {
      row[column] = value.trim().toLowerCase();
    } else if (value instanceof Date || (key.endsWith("Expiry") && typeof value === "number")) {
      row[column] = new Date(value).toISOString();
    } else {
      // undefined clears a field.
      row[column] = value === undefined ? null : value;
    }
  }
  return row;
};

const fail = (error, message = "Database error") => {
  throw new ApiError(500, `${message}: ${error.message}`);
};

const findOne = async (column, value, { withSecrets = true } = {}) => {
  const { data, error } = await supabase
    .from(TABLE)
    .select(withSecrets ? "*" : PUBLIC_COLUMNS)
    .eq(column, value)
    .maybeSingle();
  if (error) {
    if (isInvalidId(error)) return null;
    fail(error);
  }
  return fromRow(data);
};

export const findUserById = (id, options) => findOne("id", id, options);

export const findUserByEmail = (email) =>
  findOne("email", String(email).trim().toLowerCase());

// kind: "forgotPassword" | "emailVerification"
export const findUserByValidToken = async (kind, hashedToken) => {
  const tokenColumn = COLUMN_MAP[`${kind}Token`];
  const expiryColumn = COLUMN_MAP[`${kind}Expiry`];
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq(tokenColumn, hashedToken)
    .gt(expiryColumn, new Date().toISOString())
    .maybeSingle();
  if (error) fail(error);
  return fromRow(data);
};

export const createUser = async (fields) => {
  const { data, error } = await supabase
    .from(TABLE)
    .insert(await toColumns(fields))
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505") throw new ApiError(409, "User already exists");
    fail(error, "Could not create user");
  }
  return fromRow(data);
};

export const updateUser = async (id, fields) => {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ ...(await toColumns(fields)), updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) fail(error, "Could not update user");
  return fromRow(data);
};

export const toPublicUser = (user) => {
  if (!user) return null;
  const {
    passwordHash, refreshToken, forgotPasswordToken, forgotPasswordExpiry,
    emailVerificationToken, emailVerificationExpiry, ...rest
  } = user;
  return rest;
};

export const isPasswordCorrect = (user, password) =>
  bcrypt.compare(password, user.passwordHash);

export const generateAccessToken = (user) =>
  jwt.sign(
    { _id: user.id, email: user.email },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRY }
  );

export const generateRefreshToken = (user) =>
  jwt.sign(
    { _id: user.id },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRY }
  );

export const TEMPORARY_TOKEN_MINUTES = 20;

// Only the SHA-256 hash is stored, so a leaked database can't be used to reset passwords.
export const generateTemporaryToken = () => {
  const unHashedToken = crypto.randomBytes(20).toString("hex");
  const hashedToken = crypto.createHash("sha256").update(unHashedToken).digest("hex");
  const tokenExpiry = Date.now() + TEMPORARY_TOKEN_MINUTES * 60 * 1000;
  return { unHashedToken, hashedToken, tokenExpiry };
};

// Single conditional update: sets the password, clears the token and revokes
// sessions, so a link works exactly once even under concurrent clicks.
// Returns null when the token is invalid, expired or used.
export const resetPasswordWithToken = async (hashedToken, newPassword) => {
  const { data, error } = await supabase
    .from(TABLE)
    .update({
      ...(await toColumns({
        password: newPassword,
        forgotPasswordToken: null,
        forgotPasswordExpiry: null,
        refreshToken: null,
      })),
      updated_at: new Date().toISOString(),
    })
    .eq(COLUMN_MAP.forgotPasswordToken, hashedToken)
    .gt(COLUMN_MAP.forgotPasswordExpiry, new Date().toISOString())
    .select("*")
    .maybeSingle();
  if (error) fail(error, "Could not reset the password");
  return fromRow(data);
};

export const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");
