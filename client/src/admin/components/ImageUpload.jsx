import { useRef, useState } from "react";
import { ImagePlus, RefreshCw, Trash2 } from "lucide-react";
import { uploadProductImage } from "../../services/adminService";

const MAX_MB = 5;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

// Photo picker for the product form: click or drag a photo in, it uploads
// straight away (to Supabase Storage, through the server) and shows a preview.
// `value` is the photo's address; `onChange` gets the new address.
function ImageUpload({ value, onChange, onBusyChange, error }) {
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(null); // null = not uploading
  const [uploadError, setUploadError] = useState("");
  const [dragging, setDragging] = useState(false);

  async function handleFile(file) {
    if (!file) return;
    setUploadError("");
    // Quick checks here for a fast answer; the server checks again.
    if (!TYPES.includes(file.type)) {
      setUploadError("Please choose a JPG, PNG or WebP photo.");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setUploadError(`That photo is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_MB} MB.`);
      return;
    }
    setProgress(0);
    onBusyChange?.(true);
    try {
      const url = await uploadProductImage(file, setProgress);
      onChange(url);
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setProgress(null);
      onBusyChange?.(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const uploading = progress !== null;
  const shownError = uploadError || error;

  return (
    <div>
      <div
        className={`adm-upload${dragging ? " is-dragging" : ""}${shownError ? " has-error" : ""}${value ? " has-image" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!uploading) handleFile(e.dataTransfer.files?.[0]);
        }}
      >
        {value ? (
          <img src={value} alt="Product preview" className="adm-upload-preview" loading="lazy" decoding="async" />
        ) : (
          <button type="button" className="adm-upload-empty" onClick={() => inputRef.current?.click()} disabled={uploading}>
            <ImagePlus size={30} aria-hidden="true" />
            <span className="adm-upload-title">Add a photo</span>
            <span className="adm-upload-hint">Click or drag a JPG, PNG or WebP here (max {MAX_MB} MB)</span>
          </button>
        )}

        {uploading && (
          <div className="adm-upload-progress" role="status" aria-live="polite">
            <span className="adm-spinner" aria-hidden="true" />
            <span>Uploading... {progress}%</span>
            <div className="adm-progress"><div style={{ width: `${progress}%` }} /></div>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        id="product-image"
        type="file"
        accept={TYPES.join(",")}
        hidden
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {value && !uploading && (
        <div className="adm-upload-actions">
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => inputRef.current?.click()}>
            <RefreshCw size={15} aria-hidden="true" /> Replace
          </button>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm adm-text-danger" onClick={() => onChange("")}>
            <Trash2 size={15} aria-hidden="true" /> Remove
          </button>
        </div>
      )}

      {shownError && <p className="adm-field-error" role="alert">{shownError}</p>}
    </div>
  );
}

export default ImageUpload;
