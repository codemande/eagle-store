import { useState, useContext } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthContext from "../../context/AuthContext";
import "./styles/LoginRightCard.css";
import Spinner from "../loading/Spinner";

function LoginRightCard() {

  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");

  const [message, setMessage] = useState("");
  const [showPopUp, setShowPopUp] = useState(false); // state for error message
  const [timer, setTimer] = useState(null); // clear error message 

  const navigate = useNavigate();
  const location = useLocation();
  // Where to go after logging in: the page that sent the user here (e.g.
  // checkout or My Orders), or the home page. Only paths on this site.
  const from = location.state?.from;
  const afterLogin = typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? from : "/";

  const { login, loading } = useContext(AuthContext);

  // handle form submit
  async function handleSubmit(event){
    event.preventDefault();

    try{
      const { ok, message: msg } = await login(email, password);

      setMessage(msg);

      //reset timer if already showing
      if (timer) clearTimeout(timer); 
      setShowPopUp(true);

      const newTimer = setTimeout(() => {
        setShowPopUp(false);
        if (ok) navigate(afterLogin, { replace: true });
        setMessage("");
      }, 2000);

      setTimer(newTimer)
    } catch (err){
      alert("Invalid credentials", err);
    }
  }
  
  return(
    <div className="loginRightCard-container">
      <div className="loginRightCard-overlay">
        <form onSubmit={handleSubmit}>

          {showPopUp && <p className="loginRightCard-context loginRightCard-context-error">{message}</p>}
        
          <p className="loginRightCard-context">Please Enter Your Login Details</p>

          <label className="loginRightCard-label" htmlFor="email">
            Enter Email Address
          </label>
          <input className="loginRightCard-input" type="email" required
            name="email" value={email} onChange={(e) => setEmail(e.target.value)}
          />

          <label className="loginRightCard-label" htmlFor="password">
            Enter Password
          </label>
          <input className="loginRightCard-input" type="password" required
            name="password" value={password} onChange={(e) => setPassword(e.target.value)}
          />

          <Link to="/forgot-password" state={email ? { email } : undefined} className="loginRightCard-label loginRightCard-forgot">
            Forgot <span>password?</span>
          </Link>

          <button className="loginRightCard-input loginRightCard-btn" type="submit" disabled={loading}>
            {loading ? <span className="es-btn-loading"><Spinner /> Logging in…</span> : "Login"}
          </button>

          <Link to="/signUp" className="loginRightCard-label"> 
            Don't have an account? <span>Register</span>
          </Link>
        </form>
      </div>
    </div>
  )
}

export default LoginRightCard;