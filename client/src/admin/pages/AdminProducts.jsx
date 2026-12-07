import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Pencil, Trash2, Search, Star, ImageOff, Package } from "lucide-react";
import AuthContext from "../../context/AuthContext";
import { formatMoney } from "../../components/orders/orderFormat";
import { deleteProduct, listProducts } from "../../services/adminService";
import ConfirmDialog from "../components/ConfirmDialog";
import { ErrorState, LoadingRows } from "../components/States";

function Thumb({ src, alt }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return <span className="adm-thumb adm-thumb--empty"><ImageOff size={18} aria-hidden="true" /></span>;
  }
  return <img className="adm-thumb" src={src} alt={alt} loading="lazy" onError={() => setBroken(true)} />;
}

function AdminProducts() {
  const { showNotice } = useContext(AuthContext);
  const [products, setProducts] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const load = useCallback(() => {
    setError("");
    setProducts(null);
    listProducts().then(setProducts).catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  const shown = useMemo(() => {
    if (!products) return [];
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => category === "all" || p.category === category)
      .filter((p) => !q || `${p.name} ${p.slug} ${p.description}`.toLowerCase().includes(q))
      .slice()
      .reverse();
  }, [products, query, category]);

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteProduct(toDelete._id);
      setProducts((list) => list.filter((p) => p._id !== toDelete._id));
      showNotice(`${toDelete.name} was removed from the shop.`, { type: "success", title: "Product deleted" });
      setToDelete(null);
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <h1>Products</h1>
          <p className="adm-muted">
            {products ? `${products.length} ${products.length === 1 ? "product" : "products"} in the shop` : "Loading..."}
          </p>
        </div>
        <Link to="/admin/products/new" className="adm-btn adm-btn--primary">
          <Plus size={18} aria-hidden="true" /> Add product
        </Link>
      </div>

      <section className="adm-card">
        <div className="adm-toolbar">
          <label className="adm-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search products"
              aria-label="Search products"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="adm-segment" role="group" aria-label="Category">
            {["all", "indoor", "outdoor"].map((c) => (
              <button
                key={c}
                type="button"
                className={category === c ? "is-active" : ""}
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
              >
                {c === "all" ? "All" : c[0].toUpperCase() + c.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {error && <ErrorState message={error} onRetry={load} />}
        {!error && !products && <LoadingRows rows={6} label="Loading products" />}

        {products && products.length === 0 && (
          <div className="adm-state">
            <Package size={32} aria-hidden="true" />
            <p>No products yet. Add your first one to fill the shop.</p>
            <Link to="/admin/products/new" className="adm-btn adm-btn--primary">
              <Plus size={18} aria-hidden="true" /> Add product
            </Link>
          </div>
        )}

        {products && products.length > 0 && shown.length === 0 && (
          <p className="adm-empty-inline">No products match your search.</p>
        )}

        {shown.length > 0 && (
          <div className="adm-table-wrap">
            <table className="adm-table adm-table--products">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Category</th>
                  <th scope="col" className="adm-num">Price</th>
                  <th scope="col" className="adm-num">Stock</th>
                  <th scope="col"><span className="adm-sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p._id}>
                    <td data-label="Product">
                      <div className="adm-product-cell">
                        <Thumb src={p.image} alt={p.name} />
                        <div>
                          <Link to={`/admin/products/${p._id}/edit`} className="adm-product-name">{p.name}</Link>
                          <div className="adm-product-meta">
                            /{p.slug}
                            {p.isFeatured && (
                              <span className="adm-pill adm-pill--gold">
                                <Star size={12} aria-hidden="true" /> Featured
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td data-label="Category"><span className="adm-pill">{p.category}</span></td>
                    <td data-label="Price" className="adm-num">{formatMoney(p.price)}</td>
                    <td data-label="Stock" className="adm-num">
                      {p.trackStock
                        ? (p.stock === 0 ? <span className="adm-pill adm-pill--muted">Out of stock</span> : p.stock)
                        : <span className="adm-muted" title="Stock tracking is off for this product">Not tracked</span>}
                    </td>
                    <td className="adm-actions">
                      <Link to={`/admin/products/${p._id}/edit`} className="adm-icon-btn" aria-label={`Edit ${p.name}`} title="Edit">
                        <Pencil size={17} aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        className="adm-icon-btn adm-icon-btn--danger"
                        aria-label={`Delete ${p.name}`}
                        title="Delete"
                        onClick={() => { setDeleteError(""); setToDelete(p); }}
                      >
                        <Trash2 size={17} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this product?"
        message={
          <>
            <strong>{toDelete?.name}</strong> will be removed from the shop and its photo deleted.
            Past orders keep their own copy of the name and price. This can't be undone.
            {deleteError && <span className="adm-dialog-error" role="alert">{deleteError}</span>}
          </>
        }
        confirmLabel="Delete product"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

export default AdminProducts;
