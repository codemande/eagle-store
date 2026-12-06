import { useState, useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import useCart from "../context/useCart";
import { FaFacebook, FaInstagram, FaYoutube, FaShoppingCart } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import { GiHamburgerMenu } from "react-icons/gi";
import { MdClose } from "react-icons/md";
import CloseIcon from '@mui/icons-material/Close';
import { FaUserAlt, FaRegUser, FaRegEnvelope } from "react-icons/fa";
import AuthContext from "../context/AuthContext";
import { BsBoxSeam } from "react-icons/bs";
import SearchBox from "./search/SearchBox";
import './styles/Header.css';

function Header() {
  const [menuOpen, setMenuOpen] = useState(false); 
  const [cartOpen, setCartOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [showPopUp, setShowPopUp] = useState(false);//logout notification
  const [timer, setTimer] = useState(null);// clear logout notification
  const { cart, removeFromCart } = useCart();
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  //count total quantity instead of cart.length
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  // calculate total price
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  async function handleLogout() {
    setUserOpen(false);
    setMenuOpen(false);
    const msg = await logout();
    navigate("/");
    setMessage(msg);

    //reset timer if already showing
    if (timer) clearTimeout(timer); 
    setShowPopUp(true);

    const newTimer = setTimeout(() => {
      setShowPopUp(false);
      setMessage("");
    }, 5000);

    setTimer(newTimer)
  }

  function removePopUp() {
    if(timer) clearTimeout(timer);
    setShowPopUp(false);
    setMessage("");
  }

  return (
    <header className="header-desktop-header">
      <div className="header-desktop-container container" >

        <Link to="/" className="header-logo-container container">
          <img className='logo' src="/plant-logo.png" alt="eagle store logo" />
          <h1> EAGLE STORE </h1>
        </Link>
       
        <div className="header-desktop-links desktop-only">

          <ul className="desktop-pages-links links">
            <li><Link to="/">Home</Link></li>
            <li><Link to="/shop">Shop</Link></li>
            <li><Link to="/about">About</Link></li>
            <li><Link to="/contact">Contact</Link></li>

            <li>
              {!user ?
                <Link to="/login" aria-label="Login" title="Login"><FaUserAlt style={{fontSize: "18px"}}/></Link> :
                (<div>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="Account menu"
                    aria-expanded={userOpen}
                    title={user.fullname}
                    style={{cursor: "pointer"}}
                    onClick={() => setUserOpen(prev => !prev)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setUserOpen(prev => !prev); }}
                  >
                    <FaUserAlt style={{fontSize: "18px"}}/>
                  </span>

                  {userOpen &&
                    <ul className="header-desktop-account-sections">
                      <li>
                        <Link to="/account" onClick={() => setUserOpen(false)}>
                          <FaRegUser className="header-desktop-account-icons" />
                          <span className="header-desktop-account-name">My Account</span>
                        </Link>
                      </li>

                      <li><Link to="/account" onClick={() => setUserOpen(false)}><BsBoxSeam className="header-desktop-account-icons" /> <span className="header-desktop-account-name">Order</span></Link></li>

                      <li><Link to="/account" onClick={() => setUserOpen(false)}><FaRegEnvelope className="header-desktop-account-icons" /> <span className="header-desktop-account-name">Inbox</span></Link></li>

                      <hr />

                      <li className="header-desktop-btn-section"><Link to="/" className="header-desktop-account-link" onClick={(e) => { e.preventDefault(); handleLogout(); }}>Logout</Link></li>
                    </ul>
                  }
                </div>)
              }
              {showPopUp && (
                <div className="header-desktop-logout-popup">{message}<MdClose onClick={removePopUp} className="addtocart-notification-close"/></div>
              )}
            </li>
          </ul>

          <SearchBox variant="header" />
          
          <span className="header-link-socials links">
            <a href="">
              <FaFacebook />
            </a>
            <a href="">
              <FaInstagram />
            </a>
            <a href="">
              <FaYoutube/>
            </a>
            <a href="">
              <FaXTwitter />
            </a>
          </span>

          <Link className="cart-icon-link">
            <FaShoppingCart className="cart-icon" onClick={() => setCartOpen(true)} />
            <span key={cartCount} className="cart-count bounce">
              {cartCount}
            </span>
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <button
          className="mobile-only"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          { menuOpen === false ? <GiHamburgerMenu /> : <MdClose />}
          
        </button>
      </div>

      {/* Mobile Nav Panel */}
      {menuOpen && (
        <div className="mobile-nav">
          <SearchBox variant="mobile" onSearch={() => setMenuOpen(false)} />
          <Link to="/" onClick={() => setMenuOpen(false)}>
            Home
          </Link>
          <Link to="/shop" onClick={() => setMenuOpen(false)}>
            Shop
          </Link>
          <Link to="/about" onClick={() => setMenuOpen(false)}>
            About
          </Link>
          <Link to="/contact" onClick={() => setMenuOpen(false)}>
            Contact
          </Link>
          <Link to="/cart" onClick={() => {setMenuOpen(false);}} className="cart-link-mobile">
            <span style={{ position: "relative" }}>
              <FaShoppingCart className="cart-icon"/>
              <span key={cartCount} className="cart-count">
                {cartCount}
              </span>
            </span>
            Cart
          </Link>
          {!user ?
            <Link to="/login" className="cart-link-mobile" onClick={() => setMenuOpen(false)}><FaUserAlt style={{fontSize: "18px"}}/> Login </Link> :
            <>
              <Link to="/account" className="cart-link-mobile" onClick={() => setMenuOpen(false)}><FaUserAlt style={{fontSize: "18px"}}/> My Account </Link>
              <Link to="/" onClick={(e) => { e.preventDefault(); handleLogout(); }}> Logout </Link>
            </>
          }

          {cartOpen && <div className="header-cart-slide-container">
            <div className="header-cart-slide-header">
              <p className="header-cart-slide-title">Shopping Cart</p>
              <p className="header-cart-slide-close" onClick={() => setCartOpen(false)}><CloseIcon/></p>
            </div>  
          
            <div className="header-cart-slide-items">
              <p className="header-cart-slide-content">No products in the cart.</p>
            </div>
            <div className="cart-slide-button-container">
              {/* testing cart link */}
              <Link to="/cart" className="header-cart-slide-button">Continue Shopping</Link>
            </div>
          </div> }
        </div>
      )}

      {/* Cart slide overlay */}
      {cartOpen && <div className="header-cart-slide-overlay" onClick={() => setCartOpen(false)} ></div>}

      {/* Cart side slide */}
      {cartOpen && <div className="header-cart-slide-container">
        <div className="header-cart-slide-header">
          <p className="header-cart-slide-title">Shopping Cart</p>
          <p className="header-cart-slide-close" onClick={() => setCartOpen(false)}>
            <CloseIcon/>
          </p>
        </div>  
       
        <div className="header-cart-slide-items">
          {cart.length === 0 ? 
          <p className="header-cart-slide-content">No products in the cart.</p> :
            cart.map((item) => {
              return (
                <div key={item._id}>
                  <div className="cart-slide-items-container">
                    <div className="cart-slide-image-container">
                      <img src={ item.image } alt={item.name} className="cart-slide-item-image"/>
                      <div className="cart-slide-name-container">
                        <div className="cart-slide-item-name">{item.name}</div>
                        <div className="cart-slide-item-price">{item.qty} X {`$${item.price}`}</div>
                      </div>
                    </div>
                    <div className="cart-slide-item-remove">
                      <CloseIcon style={{fontSize: "small", color: "#ddd", cursor: "pointer"}} onClick={() => removeFromCart(item._id)}/>
                    </div>
                  </div>
                  <hr style={{border: "1px solid #e9e9e9ff"}} />
                </div>
              )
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
  )
}

export default Header;