import crypto from "node:crypto";
import { supabase } from "../db/supabase.js";
import { ApiError } from "./api-error.js";

// Product images in Supabase Storage. The bucket is public-read; only the
// server (secret key) can upload or delete.

export const PRODUCT_IMAGE_BUCKET = process.env.SUPABASE_PRODUCT_BUCKET || "product-images";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// The file signature is checked too (sniffImage), not just the extension.
const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export const ALLOWED_IMAGE_TYPES = Object.keys(IMAGE_TYPES);


export const sniffImage = (buffer) => {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
};

// Created on first use (supabase/storage-bucket.sql is the manual alternative).
let bucketReady = null;
const ensureBucket = () => {
  if (!bucketReady) {
    bucketReady = (async () => {
      const { data, error } = await supabase.storage.getBucket(PRODUCT_IMAGE_BUCKET);
      if (data && !error) return;
      const { error: createError } = await supabase.storage.createBucket(PRODUCT_IMAGE_BUCKET, {
        public: true,
        fileSizeLimit: MAX_IMAGE_BYTES,
        allowedMimeTypes: ALLOWED_IMAGE_TYPES,
      });
      // "already exists" is fine (concurrent request).
      if (createError && !/exist/i.test(createError.message)) {
        throw new ApiError(
          500,
          `Could not create the "${PRODUCT_IMAGE_BUCKET}" storage bucket: ${createError.message}. ` +
          "Run supabase/storage-bucket.sql in the Supabase SQL Editor."
        );
      }
    })().catch((err) => {
      bucketReady = null;
      throw err;
    });
  }
  return bucketReady;
};

export const uploadProductImage = async (file) => {
  if (!file?.buffer?.length) throw new ApiError(400, "Please choose a photo to upload");

  const type = sniffImage(file.buffer);
  if (!type) throw new ApiError(400, "That file is not a JPG, PNG or WebP photo");

  await ensureBucket();

  // Random name: never use the client-supplied file name.
  const path = `products/${new Date().getFullYear()}/${crypto.randomUUID()}.${IMAGE_TYPES[type]}`;
  const { error } = await supabase.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .upload(path, file.buffer, { contentType: type, cacheControl: "31536000", upsert: false });
  if (error) throw new ApiError(500, `Could not save the photo: ${error.message}`);

  const { data } = supabase.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
};

// Public URL -> object path. Returns null for anything else (e.g. bundled
// images in client/public), which are never deleted.
export const storagePathFromUrl = (url) => {
  if (typeof url !== "string") return null;
  const marker = `/storage/v1/object/public/${PRODUCT_IMAGE_BUCKET}/`;
  const at = url.indexOf(marker);
  if (at === -1) return null;
  const path = decodeURIComponent(url.slice(at + marker.length).split("?")[0]);
  return /^products\/[\w/-]+\.(jpg|png|webp)$/.test(path) ? path : null;
};

// Best effort: never fails the request.
export const deleteProductImage = async (url) => {
  const path = storagePathFromUrl(url);
  if (!path) return;
  const { error } = await supabase.storage.from(PRODUCT_IMAGE_BUCKET).remove([path]);
  if (error) console.warn(` ⚠️  Could not delete old photo ${path}: ${error.message}`);
};
