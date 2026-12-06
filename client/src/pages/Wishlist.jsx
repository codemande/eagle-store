import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import PageHero from "../components/orders/PageHero";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";
import ProductCard, { ProductCardSkeleton, ProductGrid } from "../components/product/ProductCard";
import useWishlist from "../context/useWishlist";
import { getProducts } from "../services/productService";
import "../components/product/Product.css";
import "../components/home/styles/ShopProduct.css";
import "./styles/Wishlist.css";
import Seo from "../seo/Seo";

// Saved plants. Works for guests too (saved in this browser); logged-in
// shoppers' hearts are kept on their account.
function Wishlist() {
  const { ids, ready, isGuest } = useWishlist();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // The shop is small, so load every product once and pick the saved ones.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getProducts()
      .then((data) => {
        if (!cancelled) setProducts(data);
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
  }, [reloadKey]);

  // Newest saved first; ids of deleted products are simply skipped.
  const saved = ids.map((id) => products.find((p) => p._id === id)).filter(Boolean);
  const busy = loading || !ready;

  return (
    <div>
      <Seo title="Your Wishlist" description="The plants you have saved at Eagle Store." noindex />
      <PageHero image="/images/shop/shop-title.jpeg" kicker="WISHLIST" title="Plants You Love" />

      <main className="wishlist-page">
        <div className="wishlist-head">
          <h2>
            Your wishlist
            {!busy && !error && <span className="wishlist-count">{saved.length}</span>}
          </h2>
          {!busy && !error && saved.length > 0 && (
            <Link to="/shop" className="wishlist-link">Keep browsing</Link>
          )}
        </div>

        {isGuest && (
          <p className="wishlist-guest">
            Your wishlist is saved in this browser.{" "}
            <Link to="/login" state={{ from: "/wishlist" }}>Log in</Link> to keep it on your account and see it on any device.
          </p>
        )}

        {error && (
          <div className="shop-state shop-state--error" role="alert">
            <p className="shop-state-title">We couldn't load your wishlist.</p>
            <p className="shop-state-text">{error}</p>
            <button type="button" className="shop-state-btn" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </button>
          </div>
        )}

        {!error && busy && (
          <ProductGrid aria-busy="true" aria-label="Loading your wishlist">
            {[0, 1, 2, 3].map((i) => <ProductCardSkeleton key={i} />)}
          </ProductGrid>
        )}

        {!error && !busy && saved.length === 0 && (
          <div className="wishlist-empty">
            <span className="wishlist-empty-icon" aria-hidden="true">
              <Heart size={28} strokeWidth={1.5} />
            </span>
            <p className="shop-state-title">No saved plants yet</p>
            <p className="shop-state-text">
              Tap the heart on any plant to save it here for later.
            </p>
            <Link to="/shop" className="shop-state-btn wishlist-shop-btn">Browse the shop</Link>
          </div>
        )}

        {!error && !busy && saved.length > 0 && (
          <ProductGrid>
            {saved.map((p) => <ProductCard key={p._id} product={p} />)}
          </ProductGrid>
        )}
      </main>

      <HomeDivider2 />
      <Footer />
    </div>
  );
}

export default Wishlist;
