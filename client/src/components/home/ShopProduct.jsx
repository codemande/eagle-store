import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import useCart from "../../context/useCart";
import { CiStar } from "react-icons/ci";
import { GiShoppingBag } from "react-icons/gi";
import { MdClose } from "react-icons/md";
import "./styles/DisplayProduct.css";
import "./styles/ShopProduct.css";
import { getProducts } from "../../services/productService";
import SearchBox from "../search/SearchBox";

function ShopProduct() {

  const [params] = useSearchParams();
  const q = (params.get("search") || "").trim();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showPopUp, setShowPopUp] = useState(false); // state for added to cart notification
  const [timer, setTimer] = useState(null); // clear add to cart notification
  const { addToCart } = useCart();

  function addIconClick() {
    //reset timer if already showing
    if (timer) clearTimeout(timer); 
    setShowPopUp(true);

    const newTimer = setTimeout(() => {
      setShowPopUp(false);
    }, 5000);

    setTimer(newTimer)
  }

  function removePopUp() {
    if(timer) clearTimeout(timer);
    setShowPopUp(false);
  }

  // Cleanup timeout when component unmounts
  useEffect(() => {
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [timer]);

 useEffect(() => {
  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await getProducts(q);
      setItems(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  fetchProducts();
}, [q]);

  return(
    <div className="shopProduct-container">

      <div className="shopProduct-select-container">
        <div className="shopProduct-search-wrap">
          <SearchBox variant="page" />
          {!loading && !error && (
            <p className="shopProduct-count">
              {q
                ? `${items.length} ${items.length === 1 ? "result" : "results"} for "${q}"`
                : `Showing all ${items.length} ${items.length === 1 ? "result" : "results"}`}
            </p>
          )}
        </div>
        <select name="" id="" className="shopProduct-select">
          <option value="">Default sorting</option>
          <option value="">Sort by latest</option>
          <option value="">Sort by price: low to high</option>
          <option value="">Sort by price: high to low</option>
        </select>
      </div>

      {loading && <p>Loading products...</p>}
      {error && <p style={{ color: "red" }}>{String(error)}</p>}

      {!loading && !error && items.length === 0 && (
        <div className="shopProduct-empty">
          <p className="shopProduct-empty-title">
            {q ? `No plants match "${q}".` : "No products yet."}
          </p>
          {q && (
            <p className="shopProduct-empty-text">
              Try a different word, check the spelling, or{" "}
              <Link to="/shop" className="shopProduct-empty-link">see all plants</Link>.
            </p>
          )}
        </div>
      )}

      <div>

        <div className="displayProduct-grid">

          {/* Add to cart notification */}
          {showPopUp && (
            <div className="addtocart-notification">Added Successfully <MdClose onClick={removePopUp} className="addtocart-notification-close"/></div>
          )}

          {!loading && 
            !error &&
            items.map((p) => {
              return (
                <Link to={`/product/${p.slug}`} className="displayProduct-item" key={p._id}>
                  <div className="displayProduct-image-container">
        
                    <img className="displayProduct-image" src={ p.image } alt={p.name} />
        
                    <div className="displayProduct-cart-container">
                      <div className="displayProduct-cart-tooltip">
                        Add to cart
                      </div>
                      <GiShoppingBag className="displayProduct-image-cart" onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        addToCart(p) 
                        addIconClick()
                      }}/>
                    </div>
                  </div>
        
                  <div className="displayProduct-description">
                    <CiStar /><CiStar className="displayProduct-stars" /><CiStar className="displayProduct-stars" /><CiStar className="displayProduct-stars" /><CiStar className="displayProduct-stars" />
                    <p className="displayProduct-name">{p.name}</p>
                    <p className="displayProduct-price">${p.price.toLocaleString()}</p>
                  </div>
                </Link>
              )
            })
          }
        </div> 
      </div>
    </div>
  )
}

export default ShopProduct;