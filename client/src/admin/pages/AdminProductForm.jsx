import { useContext, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import AuthContext from "../../context/AuthContext";
import { createProduct, listProducts, updateProduct } from "../../services/adminService";
import ImageUpload from "../components/ImageUpload";
import { ErrorState } from "../components/States";

const EMPTY = { name: "", price: "", category: "indoor", stock: "0", trackStock: false, description: "", isFeatured: false, image: "" };

// Same rules as the server (server/src/validators/index.js), so most mistakes
// are caught before anything is sent.
function validate(f) {
  const errors = {};
  const name = f.name.trim();
  if (name.length < 2 || name.length > 80) errors.name = "Name must be 2 to 80 characters";
  else if (!/[a-z0-9]/i.test(name)) errors.name = "Name needs at least one letter or number";

  const price = Number(f.price);
  if (f.price === "" || Number.isNaN(price)) errors.price = "Enter a price, for example 24.99";
  else if (price < 0 || price > 100000) errors.price = "Price must be from 0 to 100,000";
  else if (!/^\d+(\.\d{1,2})?$/.test(String(f.price).trim())) errors.price = "Use at most 2 decimals, for example 24.99";

  const stock = Number(f.stock);
  if (f.trackStock && (f.stock === "" || !Number.isInteger(stock) || stock < 0 || stock > 100000)) {
    errors.stock = "Stock must be a whole number from 0 to 100,000";
  }
  if (f.description.length > 2000) errors.description = "Description can be at most 2,000 characters";
  return errors;
}

function AdminProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showNotice } = useContext(AuthContext);

  const [form, setForm] = useState(EMPTY);
  const [original, setOriginal] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Edit: load the product into the form.
  useEffect(() => {
    if (!isEdit) return;
    listProducts()
      .then((list) => {
        const p = list.find((x) => x._id === id);
        if (!p) {
          setLoadError("This product doesn't exist any more. It may have been deleted.");
          return;
        }
        setOriginal(p);
        setForm({
          name: p.name,
          price: String(p.price),
          category: p.category || "indoor",
          stock: String(p.stock ?? 0),
          trackStock: Boolean(p.trackStock),
          description: p.description || "",
          isFeatured: Boolean(p.isFeatured),
          image: p.image || "",
        });
      })
      .catch((err) => setLoadError(err.message));
  }, [id, isEdit]);

  const set = (field) => (e) => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    const next = { ...form, [field]: value };
    setForm(next);
    if (touched[field]) setErrors(validate(next));
  };
  const blur = (field) => () => {
    setTouched((t) => ({ ...t, [field]: true }));
    setErrors(validate(form));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    const found = validate(form);
    setErrors(found);
    setTouched({ name: true, price: true, stock: true, description: true });
    if (Object.keys(found).length > 0) {
      document.getElementById(`product-${Object.keys(found)[0]}`)?.focus();
      return;
    }

    const payload = {
      name: form.name.trim(),
      price: Number(form.price),
      category: form.category,
      description: form.description.trim(),
      isFeatured: form.isFeatured,
      image: form.image,
    };
    // Stock only counts when tracking is on. trackStock is only sent when it
    // is on or was changed, so the form keeps working on databases that don't
    // have the column yet (supabase/shop-features.sql).
    if (form.trackStock) payload.stock = Number(form.stock);
    if (form.trackStock || (original && Boolean(original.trackStock) !== form.trackStock)) {
      payload.trackStock = form.trackStock;
    }

    setSaving(true);
    try {
      const saved = isEdit ? await updateProduct(id, payload) : await createProduct(payload);
      showNotice(isEdit ? `"${saved.name}" was updated` : `"${saved.name}" was added to the shop`);
      navigate("/admin/products");
    } catch (err) {
      setFormError(err.message);
      if (err.fields && Object.keys(err.fields).length) {
        setErrors(err.fields);
        setTouched((t) => ({ ...t, ...Object.fromEntries(Object.keys(err.fields).map((k) => [k, true])) }));
      }
    } finally {
      setSaving(false);
    }
  }

  const showError = (field) => (touched[field] ? errors[field] : "");

  if (loadError) {
    return (
      <div className="adm-page">
        <Link to="/admin/products" className="adm-back"><ArrowLeft size={16} aria-hidden="true" /> Products</Link>
        <ErrorState message={loadError} />
      </div>
    );
  }

  const loading = isEdit && !original;

  return (
    <div className="adm-page">
      <Link to="/admin/products" className="adm-back"><ArrowLeft size={16} aria-hidden="true" /> Products</Link>
      <div className="adm-page-head">
        <div>
          <h1>{isEdit ? "Edit product" : "Add product"}</h1>
          <p className="adm-muted">
            {isEdit ? <>Changes show in the shop as soon as you save.</> : "Fill in the details and add a photo."}
          </p>
        </div>
      </div>

      <form className={`adm-form${loading ? " is-loading" : ""}`} onSubmit={handleSubmit} noValidate aria-busy={loading}>
        <div className="adm-form-grid">
          <section className="adm-card adm-form-main">
            <h2>Details</h2>

            <Field id="product-name" label="Name" error={showError("name")} required>
              <input id="product-name" value={form.name} onChange={set("name")} onBlur={blur("name")} maxLength={80} placeholder="e.g. Monstera Deliciosa" aria-invalid={!!showError("name")} autoFocus={!isEdit} />
            </Field>

            <div className="adm-row">
              <Field id="product-price" label="Price (USD)" error={showError("price")} required>
                <div className="adm-input-prefix">
                  <span aria-hidden="true">$</span>
                  <input id="product-price" inputMode="decimal" value={form.price} onChange={set("price")} onBlur={blur("price")} placeholder="0.00" aria-invalid={!!showError("price")} />
                </div>
              </Field>
              <Field
                id="product-stock"
                label="Stock"
                error={showError("stock")}
                hint={form.trackStock ? (Number(form.stock) === 0 ? "Shows as \"Out of stock\"" : Number(form.stock) <= 5 ? `Shows "Only ${form.stock} left"` : "In stock") : "Not tracked"}
              >
                <input id="product-stock" type="number" min="0" step="1" value={form.stock} onChange={set("stock")} onBlur={blur("stock")} aria-invalid={!!showError("stock")} disabled={!form.trackStock} />
              </Field>
            </div>

            <label className="adm-switch adm-switch--spaced">
              <input type="checkbox" checked={form.trackStock} onChange={set("trackStock")} />
              <span className="adm-switch-track" aria-hidden="true" />
              <span>
                <strong>Track stock</strong>
                <small>Shows "Only 3 left" or "Out of stock" in the shop and stops overselling. Paid orders lower the stock. Off: always available.</small>
              </span>
            </label>

            <Field id="product-category" label="Category">
              <select id="product-category" value={form.category} onChange={set("category")}>
                <option value="indoor">Indoor</option>
                <option value="outdoor">Outdoor</option>
              </select>
            </Field>

            <Field
              id="product-description"
              label="Description"
              error={showError("description")}
              hint={`${form.description.length}/2000`}
            >
              <textarea id="product-description" rows={5} value={form.description} onChange={set("description")} onBlur={blur("description")} placeholder="What makes this plant special? Light, water, size..." aria-invalid={!!showError("description")} />
            </Field>

            <label className="adm-switch">
              <input type="checkbox" checked={form.isFeatured} onChange={set("isFeatured")} />
              <span className="adm-switch-track" aria-hidden="true" />
              <span>
                <strong>Featured product</strong>
                <small>Mark it as a highlight of the shop</small>
              </span>
            </label>
          </section>

          <section className="adm-card adm-form-side">
            <h2>Photo</h2>
            <ImageUpload
              value={form.image}
              onChange={(url) => setForm((f) => ({ ...f, image: url }))}
              onBusyChange={setUploading}
              error={errors.image}
            />
            <p className="adm-muted adm-small">
              Square photos look best. Stored free in Supabase Storage.
            </p>
          </section>
        </div>

        {formError && <p className="adm-form-error" role="alert">{formError}</p>}

        <div className="adm-form-bar">
          <Link to="/admin/products" className="adm-btn adm-btn--ghost">Cancel</Link>
          <button type="submit" className="adm-btn adm-btn--primary" disabled={saving || uploading || loading}>
            {saving ? <span className="adm-spinner adm-spinner--sm" aria-hidden="true" /> : <Save size={18} aria-hidden="true" />}
            {saving ? "Saving..." : uploading ? "Wait for the photo..." : isEdit ? "Save changes" : "Add product"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ id, label, error, hint, required, children }) {
  return (
    <div className={`adm-field${error ? " has-error" : ""}`}>
      <div className="adm-label-row">
        <label htmlFor={id}>
          {label}
          {required && <span className="adm-required" aria-hidden="true"> *</span>}
        </label>
        {hint && <span className="adm-hint">{hint}</span>}
      </div>
      {children}
      {error && <p className="adm-field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

export default AdminProductForm;
