import Header from "../Header";
import "../../pages/styles/pages-section.css";

// The dark photo banner with the site header that every page uses.
function PageHero({ image, kicker, title }) {
  return (
    <header className="pages-header" style={{ backgroundImage: `url(${image})` }}>
      <div className="pages-header-overlay">
        <Header />
        <div className="pages-title-container">
          <h1>{kicker}</h1>
          <p>{title}</p>
        </div>
      </div>
    </header>
  );
}

export default PageHero;
