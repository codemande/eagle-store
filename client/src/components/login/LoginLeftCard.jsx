import { Link } from "react-router-dom";

import "./styles/LoginLeftCard.css"

// The white side panel of the login screens. The password reset pages pass
// their own title and text, and hide the sign-in options.
const DEFAULT_TEXT =
  "We’re excited to have you back where your love for nature meets smart design. Sign in to keep growing your plant collection, access expert tips, and stay inspired by nature’s calm and color.";

function LoginLeftCard({ title = "Welcome Back!", text = DEFAULT_TEXT, showOptions = true }) {
  return(
    <div className="loginLeftCard-container">

      <div className="loginLeftCard-top-container">

        <Link to="/" className="loginLeftCard-logo-container">
          <img className="loginLeftCard-logo" src="/plant-logo.png" alt="Eagle Store logo" loading="lazy" decoding="async" width="256" height="256" />
          <p className="loginLeftCard-name">EAGLE STORE</p>
        </Link>

        <h1 className="loginLeftCard-header">{title}</h1>
        <p className="loginLeftCard-text">{text}</p>

        {showOptions && (<>
        <div className="loginLeftCard-login-options">
          <img className="loginLeftCard-login-option-logo" src="/google.png" alt="google logo" loading="lazy" decoding="async" width="96" height="96" />
          <p className="loginLeftCard-login-option-text">Login with Google</p>
        </div>
        
        <p>or</p>
        <div className="loginLeftCard-login-options">
          <img className="loginLeftCard-login-option-logo" src="/gmail.png" alt="mail logo" loading="lazy" decoding="async" width="96" height="96" />
          <p className="loginLeftCard-login-option-text">Login with Email Address</p>
        </div>
        </>)}
      </div>

      <div className="loginLeftCard-image-container">
        <img className="loginLeftCard-image" src="/loginleftimage.png" alt="" loading="lazy" decoding="async" width="720" height="720" />
      </div>
    </div>
  )
}

export default LoginLeftCard;