import multer from "multer";
import { ApiError } from "../utils/api-error.js";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "../utils/storage.js";

// Reads ONE photo (form field "image") into memory. Nothing touches the
// server's disk; utils/storage.js sends it straight to Supabase Storage.
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 5, parts: 6 },
  fileFilter: (req, file, callback) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      return callback(new ApiError(400, "Please upload a JPG, PNG or WebP photo"));
    }
    callback(null, true);
  },
}).single("image");

// Wraps multer so its errors get the API's usual JSON shape and a clear message.
export const uploadSingleImage = (req, res, next) => {
  imageUpload(req, res, (err) => {
    if (!err) return next();
    if (err instanceof ApiError) return next(err);
    if (err instanceof multer.MulterError) {
      const message =
        err.code === "LIMIT_FILE_SIZE"
          ? `The photo is too large. The limit is ${MAX_IMAGE_BYTES / 1024 / 1024} MB.`
          : err.code === "LIMIT_UNEXPECTED_FILE" || err.code === "LIMIT_FILE_COUNT"
            ? "Upload one photo at a time, in the \"image\" field"
            : "The upload could not be read. Please try again.";
      return next(new ApiError(err.code === "LIMIT_FILE_SIZE" ? 413 : 400, message));
    }
    return next(new ApiError(400, "The upload could not be read. Please try again."));
  });
};
