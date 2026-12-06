import { Link } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import "./styles/pages-section.css";
import "./styles/NotFound.css";
import Seo from "../seo/Seo";

// Shown for any address the site does not know, and for products that do not exist.
function NotFound() {
  return (
    <div className="pages-header-container">
      <Seo title="Page Not Found" description="Sorry, we could not find that page." noindex />
      <header className="pages-header">
        <div className="pages-header-overlay">
          <Header />
          <div className="pages-title-container">
            <h1>404</h1>
            <p>Page Not Found</p>
          </div>
        </div>
      </header>

      <main className="notFound-container">
        <p className="notFound-text">
          Sorry, we couldn't find that page. It may have moved, or the link may be wrong.
        </p>
        <div className="notFound-links">
          <Link to="/" className="notFound-button">Back to Home</Link>
          <Link to="/shop" className="notFound-button notFound-button--outline">Browse the Shop</Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default NotFound;
