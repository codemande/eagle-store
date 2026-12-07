import { useCallback, useContext, useEffect, useState } from "react";
import { useParams, Link, useLocation } from "react-router-dom";
import { ChevronRight, Minus, Plus, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import useCart from "../context/useCart";
import AuthContext from "../context/AuthContext";
import PageHero from "../components/orders/PageHero";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";
import StarRating from "../components/product/StarRating";
import StockBadge from "../components/product/StockBadge";
import WishlistButton from "../components/product/WishlistButton";
import ReviewsSection from "../components/reviews/ReviewsSection";
import { stockStatus, formatPrice, categoryLabel } from "../components/product/productUtils";
import "../components/product/Product.css";
import "../components/home/styles/ShopProduct.css";
import "./styles/Product.css";
import { getProductBySlug } from "../services/productService";
import NotFound from "./NotFound";
import Seo from "../seo/Seo";
import { absoluteUrl, SITE_NAME } from "../seo/site";

// JSON-LD for rich search results.
function productJsonLd(product, rating) {
  const status = stockStatus(product);
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: [absoluteUrl(product.image)],
    description: product.description || `${product.name} from ${SITE_NAME}.`,
    sku: String(product._id),
    category: product.category ? categoryLabel(product.category) : undefined,
    brand: { "@type": "Brand", name: SITE_NAME },
    offers: {
      "@type": "Offer",
      url: absoluteUrl(`/product/${product.slug}`),
      priceCurrency: "USD",
      price: Number(product.price).toFixed(2),
      availability: status.kind === "out" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };
  if (rating?.count > 0) {
    data.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(rating.average).toFixed(1),
      reviewCount: rating.count,
    };
  }
  return data;
}

function ProductSkeleton() {
  return (
    <div className="pdp" aria-busy="true" aria-label="Loading product">
      <div className="pdp-media skeleton" />
      <div className="pdp-info">
        <span className="skeleton skeleton-line" style={{ width: 90 }} />
        <span className="skeleton skeleton-line" style={{ width: "70%", height: 34 }} />
        <span className="skeleton skeleton-line" style={{ width: 160 }} />
        <span className="skeleton skeleton-line" style={{ width: 100, height: 26 }} />
        <span className="skeleton skeleton-line" style={{ width: "100%", height: 64 }} />
        <span className="skeleton skeleton-line" style={{ width: "100%", height: 52 }} />
      </div>
    </div>
  );
}

function Product() {
  const { slug } = useParams();
  const location = useLocation();
  const { cart, addToCart } = useCart();
  const { showNotice } = useContext(AuthContext);

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [qty, setQty] = useState(1);
  const [rating, setRating] = useState(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setNotFound(false);
    setQty(1);
    getProductBySlug(slug)
      .then((data) => {
        if (cancelled) return;
        setProduct(data);
        setRating(data.rating || null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (String(err) === "Product not found") setNotFound(true);
        else setError(String(err) || "Failed to load product.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey]);

  // Scroll to reviews when returning from "Log in to write a review".
  useEffect(() => {
    if (!loading && product && location.hash === "#reviews") {
      document.getElementById("reviews")?.scrollIntoView();
    }
  }, [loading, product, location.hash]);

  const handleSummary = useCallback((summary) => {
    setRating({ average: summary.average, count: summary.count });
  }, []);

  if (notFound) return <NotFound />;

  const status = product ? stockStatus(product) : null;
  const inCart = product ? cart.find((item) => item._id === product._id)?.qty || 0 : 0;
  const canAdd = status ? Math.max(0, status.max - inCart) : 0;
  const soldOut = status?.kind === "out";

  function handleAdd() {
    if (qty > canAdd) return;
    addToCart(product, qty);
    showNotice?.(`${qty} × ${product.name}`, {
      type: "success",
      title: "Added to your cart",
      action: { label: "View cart", to: "/cart" },
    });
    setQty(1);
  }

  return (
    <div>
      {product ? (
        <Seo
          title={product.name}
          description={product.description || `Buy ${product.name} online at ${SITE_NAME}. Free shipping and secure checkout.`}
          image={product.image}
          type="product"
          jsonLd={productJsonLd(product, rating)}
        />
      ) : (
        <Seo title={error ? "Plant unavailable" : "Loading plant"} />
      )}
      <PageHero
        image="/slug-header.webp"
        kicker="PRODUCT VIEW"
        title={product ? product.name : loading ? " " : "Product"}
      />

      <main className="pdp-page">
        <nav className="pdp-breadcrumb" aria-label="Breadcrumb">
          <Link to="/shop">Shop</Link>
          {product?.category && (
            <>
              <ChevronRight size={14} aria-hidden="true" />
              <Link to={`/shop?category=${product.category}`}>{categoryLabel(product.category)}</Link>
            </>
          )}
          {product && (
            <>
              <ChevronRight size={14} aria-hidden="true" />
              <span aria-current="page">{product.name}</span>
            </>
          )}
        </nav>

        {loading && <ProductSkeleton />}

        {!loading && error && (
          <div className="shop-state shop-state--error pdp-error" role="alert">
            <p className="shop-state-title">We couldn't load this plant.</p>
            <p className="shop-state-text">{error}</p>
            <button type="button" className="shop-state-btn" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </button>
          </div>
        )}

        {!loading && !error && product && (
          <div className="pdp">
            <div className={`pdp-media${soldOut ? " is-sold-out" : ""}`}>
              <img
                src={product.image}
                alt={product.name}
                className="pdp-image"
                width="600"
                height="600"
                decoding="async"
                fetchPriority="high"
              />
              <StockBadge product={product} className="pdp-media-badge" />
            </div>

            <div className="pdp-info">
              {product.category && <p className="pdp-category">{categoryLabel(product.category)} plant</p>}
              <h2 className="pdp-name">{product.name}</h2>

              <a href="#reviews" className="pdp-rating" onClick={(e) => {
                e.preventDefault();
                document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" });
              }}>
                <StarRating value={rating?.average} count={rating?.count ?? 0} size={18} showCount={false} />
                <span>
                  {rating?.count
                    ? `${rating.average.toFixed(1)} · ${rating.count} ${rating.count === 1 ? "review" : "reviews"}`
                    : "No reviews yet · Write the first"}
                </span>
              </a>

              <div className="pdp-price-row">
                <p className="pdp-price">{formatPrice(product.price)}</p>
                <StockBadge product={product} showInStock />
              </div>

              {product.description && <p className="pdp-description">{product.description}</p>}

              <div className="pdp-buy">
                <div className="pdp-qty" role="group" aria-label="Quantity">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    disabled={soldOut || qty <= 1}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={16} aria-hidden="true" />
                  </button>
                  <output aria-live="polite" aria-label={`Quantity ${qty}`}>{qty}</output>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(Math.max(1, canAdd), q + 1))}
                    disabled={soldOut || qty >= canAdd}
                    aria-label="Increase quantity"
                  >
                    <Plus size={16} aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  className="pdp-add"
                  onClick={handleAdd}
                  disabled={soldOut || canAdd < 1}
                >
                  <ShoppingBag size={18} strokeWidth={1.75} aria-hidden="true" />
                  {soldOut
                    ? "Out of stock"
                    : canAdd < 1
                      ? "All available are in your cart"
                      : `Add ${qty} to cart · ${formatPrice(product.price * qty)}`}
                </button>
              </div>

              <WishlistButton product={product} withLabel className="pdp-wish" />

              {soldOut && (
                <p className="pdp-note">
                  This plant is sold out right now. Save it to your wishlist to find it again easily.
                </p>
              )}
              {!soldOut && inCart > 0 && (
                <p className="pdp-note">
                  You have {inCart} in your <Link to="/cart">cart</Link>.
                </p>
              )}

              <ul className="pdp-perks">
                <li><Truck size={18} aria-hidden="true" /> Free shipping on every order</li>
                <li><ShieldCheck size={18} aria-hidden="true" /> Secure checkout</li>
              </ul>
            </div>
          </div>
        )}
      </main>

      {!loading && !error && product && (
        <ReviewsSection key={product._id} product={product} onSummary={handleSummary} />
      )}

      <HomeDivider2/>
      <Footer/>
    </div>
  )
}

export default Product;
