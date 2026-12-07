import { Link } from "react-router-dom";
import { ArrowLeft, Truck, ShieldCheck, Sprout } from "lucide-react";
import ThemeToggle from "../../theme/ThemeToggle";
import "./Auth.css";

const PERKS = [
  { icon: Truck, text: "Free shipping on every order" },
  { icon: ShieldCheck, text: "Secure checkout and private account" },
  { icon: Sprout, text: "Healthy plants, packed with care" },
];

// Shared frame for the log in, sign up and password pages: a slim top bar,
// a brand panel (desktop) and the form card. The form goes first in the
// page so screen readers and keyboards reach it straight away; CSS puts the
// brand panel on the left.
function AuthLayout({ brandTitle, brandText, children }) {
  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <Link to="/" className="auth-logo">
          <img src="/plant-logo.png" alt="" width="40" height="40" decoding="async" />
          <span>EAGLE STORE</span>
          <span className="visually-hidden"> home page</span>
        </Link>
        <div className="auth-topbar-actions">
          <Link to="/shop" className="auth-back">
            <ArrowLeft size={18} aria-hidden="true" />
            <span>Back to shop</span>
          </Link>
          <ThemeToggle className="auth-icon-btn" size={20} />
        </div>
      </header>

      <main id="main" className="auth-main">
        <div className="auth-shell">
          <section className="auth-panel">{children}</section>

          <aside className="auth-brand" aria-label="Why shop with Eagle Store">
            <div className="auth-brand-copy">
              <p className="auth-brand-eyebrow">Eagle Store</p>
              <p className="auth-brand-title">{brandTitle}</p>
              <p className="auth-brand-text">{brandText}</p>
              <ul className="auth-perks">
                {PERKS.map((perk) => {
                  const Icon = perk.icon;
                  return (
                    <li key={perk.text}>
                      <span className="auth-perk-icon"><Icon size={18} aria-hidden="true" /></span>
                      {perk.text}
                    </li>
                  );
                })}
              </ul>
            </div>
            <img
              className="auth-brand-plant"
              src="/loginleftimage.png"
              alt=""
              width="720"
              height="720"
              decoding="async"
            />
          </aside>
        </div>
      </main>

      <footer className="auth-footer">
        <p>© {new Date().getFullYear()} Eagle Store. A demo shop: no real orders are shipped.</p>
      </footer>
    </div>
  );
}

export default AuthLayout;
