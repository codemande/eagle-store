import { Link } from "react-router-dom";
import "./styles/HomeCategories.css";

// Each tile opens the shop already filtered, using the same address-bar
// filters as the shop page (see components/shop/shopFilters.js). Products
// only have an indoor/outdoor category, so Succulents and Desert Bloom use
// the shop search instead.
const CATEGORIES = [
  { name: "House Plants", to: "/shop?category=indoor", image: "/images/products/house-plant.jpg", alt: "house plants" },
  { name: "Outdoor Plants", to: "/shop?category=outdoor", image: "/images/products/outdoor-plant.jpg", alt: "outdoor plants" },
  { name: "Succulents", to: "/shop?search=succulent", image: "/images/products/succulents.jpg", alt: "succulents" },
  { name: "Desert Bloom", to: "/shop?search=bloom", image: "/images/products/dessert-bloom.jpg", alt: "desert bloom" },
];

function HomeCategories() {
  return(
    <div className="homeCategories-container">
      <h2 className="homeCategories-header">Our Categories</h2>

      <div className="homeCategories-contents">
        {CATEGORIES.map((category) => (
          <Link key={category.name} to={category.to} className="homeCategories-item"
            aria-label={`Shop ${category.name}`}>
            <span className="homeCategories-image-wrap">
              <img src={category.image} alt={category.alt} className="homeCategories-image" loading="lazy" decoding="async" width="455" height="479" />
            </span>
            <p className="homeCategories-name">{category.name}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}

export default HomeCategories;
