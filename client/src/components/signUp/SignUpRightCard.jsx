import { useState } from "react";
import { Link } from "react-router-dom";
import apiClient from "../../services/apiClient";
import { useNavigate } from "react-router-dom";
import "../login/styles/LoginRightCard.css";
import Spinner from "../loading/Spinner";

function SignUpRightCard() {

  const [formData, setFormData] = useState({
    fullname: "",
    email: "",
    phone: "",
    password: "",
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  // Handle input change
  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Handle form submit
  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try{
      await apiClient.post("/api/v1/auth/register", formData);

      setMessage("Registration successful!");
      setFormData({ fullname: "", email: "", phone: "", password: "" });

      setTimeout(() => {
        navigate("/login")
      }, 3000);
     
    } catch (err) {
      console.error(err);
      // The server explains what went wrong, e.g. "User already exists" or
      // "Too many accounts created from this network".
      const data = err.response?.data;
      if (data?.errors?.length) {
        setMessage(Object.values(data.errors[0])[0]);
      } else if (data?.message || data?.error) {
        setMessage(data.message || data.error);
      } else {
        setMessage("Something went wrong, Try again.");
      } 
    } finally {
      setLoading(false);
    }
  };

  return(
    <div className="loginRightCard-container">
      <div className="loginRightCard-overlay">
        <form onSubmit={handleSubmit}>
          <p className="loginRightCard-context">Create Your Account Below.</p>

          <label className="loginRightCard-label" htmlFor="email">
            Enter Email Address
          </label>
          <input className="loginRightCard-input" type="text" required
            name="email" value={formData.email} onChange={handleChange}
          />

          <label className="loginRightCard-label" htmlFor="password">
            Enter Password
          </label>
          <input className="loginRightCard-input" type="password" required
            name="password" value={formData.password} onChange={handleChange}
          />

          <label className="loginRightCard-label" htmlFor="fullname">
            Full Name
          </label>
          <input className="loginRightCard-input" type="text" required
            name="fullname" value={formData.fullname} onChange={handleChange}
          />

          <label className="loginRightCard-label" htmlFor="password">
            Phone Number
          </label>
          <input className="loginRightCard-input" type="text" required
            name="phone" value={formData.phone} onChange={handleChange}
          />

          <div className="loginRightCard-label loginRightCard-forgot" style={{display: "flex", alignItems:"center"}}>
            <input type="checkbox" checked style={{margin: "0 10px", accentColor: "rgb(26, 77, 26)"}} />
            <span>I agree with the rules</span>
          </div>

          {message && <p style={{textAlign: "center", color: "var(--t-fg-444444)"}}>{message}</p>}

          <button className="loginRightCard-input loginRightCard-btn"
            type="submit" disabled={loading}
          >
            {loading ? <span className="es-btn-loading"><Spinner /> Creating account…</span> : "Sign Up"}
          </button>

          <Link to="/login" className="loginRightCard-label"> 
            Already have an account? <span>Login</span>
          </Link>
        </form>
      </div>
    </div>
  )
}

export default SignUpRightCard;