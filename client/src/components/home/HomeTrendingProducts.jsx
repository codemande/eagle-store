import { useEffect, useState } from "react";
import "./styles/DisplayProduct.css";
import { getProducts } from "../../services/productService";
import ProductCard, { ProductCardSkeleton, ProductGrid } from "../product/ProductCard";

// Home page row of 3 plants: the last 3 in the shop's featured order.
function HomeTrendingProducts() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getProducts()
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch((err) => {
        if (!cancelled) setError(String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return(
    <section className="displayProduct-container">

      <h2 className="displayProduct-title">Trending Products</h2>

      {error && <p className="displayProduct-error" role="alert">We couldn't load these plants right now.</p>}

      {!error && (
        <ProductGrid className="pgrid--three" aria-busy={loading}>
          {loading
            ? [0, 1, 2].map((i) => <ProductCardSkeleton key={i} />)
            : items.slice(-3).map((p) => <ProductCard key={p._id} product={p} />)}
        </ProductGrid>
      )}
    </section>
  )
}

export default HomeTrendingProducts;
