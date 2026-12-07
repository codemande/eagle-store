import { useState, useContext, useEffect, useRef } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { UserRound, ShoppingBag, Menu, X, Package, Mail, LogOut, LogIn, LayoutDashboard, Heart } from "lucide-react";
import useCart from "../context/useCart";
import useWishlist from "../context/useWishlist";
import AuthContext from "../context/AuthContext";
import SearchBox from "./search/SearchBox";
import ThemeToggle from "../theme/ThemeToggle";
import './styles/Header.css';
import { canViewAdmin } from "../context/roles";
import useMyUnreadCount from "../context/useMyUnreadCount";

const ICON_SIZE = 20;
const ICON_STROKE = 1.75;

const PAGES = [
  { to: "/", label: "Home", end: true },
  { to: "/shop", label: "Shop" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

function CartBadge({ count }) {
  if (count <= 0) return null;
  return (
    <span key={count} className="cart-count bounce" aria-hidden="true">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const { cart, removeFromCart } = useCart();
  const { count: wishCount } = useWishlist();
  const wishLabel = `Wishlist, ${wishCount} ${wishCount === 1 ? "plant" : "plants"}`;
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const accountRef = useRef(null);
  const unreadReplies = useMyUnreadCount();

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartLabel = `Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`;

  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  useEffect(() => {
    if (!cartOpen) return;
    const onKeyDown = (e) => { if (e.key === "Escape") setCartOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [cartOpen]);

  useEffect(() => {
    if (!userOpen) return;
    function onPointerDown(e) {
      if (accountRef.current && !accountRef.current.contains(e.target)) setUserOpen(false);
    }
    function onKeyDown(e) {
      if (e.key === "Escape") setUserOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [userOpen]);

  // Navigate home before logging out so members-only pages don't redirect to /login.
  async function handleLogout() {
    setUserOpen(false);
    setMenuOpen(false);
    navigate("/");
    await logout();
  }

  const closeMenu = () => setMenuOpen(false);
  const isAdmin = canViewAdmin(user);

  return (
    <header className="header-desktop-header">
      <div className="header-desktop-container container">

        <Link to="/" className="header-logo-container container">
          <img className="logo" src="/plant-logo.png" alt="Eagle Store logo" width="56" height="56" decoding="async" />
          <h1>EAGLE STORE</h1>
        </Link>

        {/* Desktop: page links in the middle */}
        <nav className="header-nav desktop-only" aria-label="Main">
          <ul className="desktop-pages-links">
            {PAGES.map((p) => (
              <li key={p.to}>
                <NavLink to={p.to} end={p.end} className="header-nav-link">{p.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* Desktop: search, account and cart on the right */}
        <div className="header-actions desktop-only">
          <SearchBox variant="header" />

          <span className="header-actions-divider" aria-hidden="true" />

          <ThemeToggle className="header-icon-btn" size={ICON_SIZE} />

          <div className="header-account" ref={accountRef}>
            {!user ? (
              <Link to="/login" className="header-icon-btn" aria-label="Login" title="Login">
                <UserRound size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" />
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  className={`header-icon-btn${userOpen ? " is-active" : ""}`}
                  aria-label={unreadReplies > 0 ? `Account menu, ${unreadReplies} unread ${unreadReplies === 1 ? "reply" : "replies"}` : "Account menu"}
                  aria-haspopup="menu"
                  aria-expanded={userOpen}
                  title={user.fullname}
                  onClick={() => setUserOpen((prev) => !prev)}
                >
                  <UserRound size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" />
                  {unreadReplies > 0 && <span className="header-unread-dot" aria-hidden="true" />}
                </button>

                {userOpen && (
                  <div className="header-account-menu" role="menu">
                    {user.fullname && (
                      <p className="header-account-greeting">Hi, {user.fullname.split(" ")[0]}</p>
                    )}
                    {isAdmin && (
                      <Link to="/admin" role="menuitem" className="header-account-item header-account-admin" onClick={() => setUserOpen(false)}>
                        <LayoutDashboard size={18} strokeWidth={ICON_STROKE} aria-hidden="true" />
                        Admin dashboard
                      </Link>
                    )}
                    <Link to="/account" role="menuitem" className="header-account-item" onClick={() => setUserOpen(false)}>
                      <UserRound size={18} strokeWidth={ICON_STROKE} aria-hidden="true" />
                      My Account
                    </Link>
                    <Link to="/orders" role="menuitem" className="header-account-item" onClick={() => setUserOpen(false)}>
                      <Package size={18} strokeWidth={ICON_STROKE} aria-hidden="true" />
                      My Orders
                    </Link>
                    <Link to="/wishlist" role="menuitem" className="header-account-item" onClick={() => setUserOpen(false)}>
                      <Heart size={18} strokeWidth={ICON_STROKE} aria-hidden="true" />
                      Wishlist
                    </Link>
                    <Link to="/messages" role="menuitem" className="header-account-item" onClick={() => setUserOpen(false)}>
                      <Mail size={18} strokeWidth={ICON_STROKE} aria-hidden="true" />
                      Inbox
                      {unreadReplies > 0 && (
                        <span className="header-menu-count" aria-label={`${unreadReplies} unread`}>{unreadReplies}</span>
                      )}
                    </Link>
                    <hr className="header-account-sep" />
                    <button type="button" role="menuitem" className="header-account-item header-account-logout" onClick={handleLogout}>
                      <LogOut size={18} strokeWidth={ICON_STROKE} aria-hidden="true" />
                      Logout
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <Link to="/wishlist" className="header-icon-btn" aria-label={wishLabel} title="Wishlist">
            <Heart size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" />
            <CartBadge count={wishCount} />
          </Link>

          <button
            type="button"
            className="header-icon-btn"
            aria-label={cartLabel}
            title="Cart"
            onClick={() => setCartOpen(true)}
          >
            <ShoppingBag size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" />
            <CartBadge count={cartCount} />
          </button>
        </div>

        {/* Mobile: cart and menu buttons on the right */}
        <div className="header-actions mobile-only">
          <Link to="/wishlist" className="header-icon-btn" aria-label={wishLabel} onClick={closeMenu}>
            <Heart size={22} strokeWidth={ICON_STROKE} aria-hidden="true" />
            <CartBadge count={wishCount} />
          </Link>
          <Link to="/cart" className="header-icon-btn" aria-label={cartLabel} onClick={closeMenu}>
            <ShoppingBag size={22} strokeWidth={ICON_STROKE} aria-hidden="true" />
            <CartBadge count={cartCount} />
          </Link>
          <button
            type="button"
            className="header-icon-btn"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen
              ? <X size={24} strokeWidth={ICON_STROKE} aria-hidden="true" />
              : <Menu size={24} strokeWidth={ICON_STROKE} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav Panel */}
      {menuOpen && (
        <nav className="mobile-nav" id="mobile-nav" aria-label="Mobile">
          <SearchBox variant="mobile" onSearch={closeMenu} />
          {PAGES.map((p) => (
            <NavLink key={p.to} to={p.to} end={p.end} onClick={closeMenu}>{p.label}</NavLink>
          ))}
          <hr className="mobile-nav-sep" />
          <ThemeToggle withLabel className="mobile-nav-icon-link mobile-nav-theme" size={ICON_SIZE} />
          <Link to="/wishlist" className="mobile-nav-icon-link" onClick={closeMenu}>
            <Heart size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" /> Wishlist{wishCount > 0 ? ` (${wishCount})` : ""}
          </Link>
          {!user ? (
            <Link to="/login" className="mobile-nav-icon-link" onClick={closeMenu}>
              <LogIn size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" /> Login
            </Link>
          ) : (
            <>
              {isAdmin && (
                <Link to="/admin" className="mobile-nav-icon-link" onClick={closeMenu}>
                  <LayoutDashboard size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" /> Admin dashboard
                </Link>
              )}
              <Link to="/account" className="mobile-nav-icon-link" onClick={closeMenu}>
                <UserRound size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" /> My Account
              </Link>
              <Link to="/orders" className="mobile-nav-icon-link" onClick={closeMenu}>
                <Package size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" /> My Orders
              </Link>
              <Link to="/messages" className="mobile-nav-icon-link" onClick={closeMenu}>
                <Mail size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" /> Inbox{unreadReplies > 0 ? ` (${unreadReplies} new)` : ""}
              </Link>
              <button type="button" className="mobile-nav-icon-link mobile-nav-logout" onClick={handleLogout}>
                <LogOut size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" /> Logout
              </button>
            </>
          )}
        </nav>
      )}

      {/* Cart slide overlay */}
      {cartOpen && <div className="header-cart-slide-overlay" onClick={() => setCartOpen(false)}></div>}

      {/* Cart side slide */}
      {cartOpen && <div className="header-cart-slide-container" role="dialog" aria-label="Shopping cart">
        <div className="header-cart-slide-header">
          <p className="header-cart-slide-title">Shopping Cart</p>
          <button type="button" className="header-cart-slide-close" aria-label="Close cart" onClick={() => setCartOpen(false)}>
            <X size={ICON_SIZE} strokeWidth={ICON_STROKE} aria-hidden="true" />
          </button>
        </div>

        <div className="header-cart-slide-items">
          {cart.length === 0 ?
            <p className="header-cart-slide-content">No products in the cart.</p> :
            cart.map((item) => {
              return (
                <div key={item._id}>
                  <div className="cart-slide-items-container">
                    <div className="cart-slide-image-container">
                      <img src={item.image} alt={item.name} className="cart-slide-item-image" width="65" height="65" loading="lazy" decoding="async" />
                      <div className="cart-slide-name-container">
                        <div className="cart-slide-item-name">{item.name}</div>
                        <div className="cart-slide-item-price">{item.qty} X {`$${item.price}`}</div>
                      </div>
                    </div>
                    <button type="button" className="cart-slide-item-remove" aria-label={`Remove ${item.name}`} onClick={() => removeFromCart(item._id)}>
                      <X size={12} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                  <hr className="cart-slide-sep" />
                </div>
              );
            })
          }
        </div>

        <div className="cart-slide-button-container">
          {cart.length === 0 ?
            <Link to="/shop" className="header-cart-slide-button">
              Continue Shopping
            </Link>
            :
            <div>
              <div className="header-cart-slide-subtotal-wrap">
                <p>Subtotal:</p>
                <p>${total}</p>
              </div>
              <Link to="/cart" className="header-cart-slide-button">
                View Cart
              </Link>
              <Link to="/checkout" className="header-cart-slide-button">
                Checkout
              </Link>
            </div>
          }
        </div>
      </div>}
    </header>
  );
}

export default Header;
