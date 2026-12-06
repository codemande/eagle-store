
import LoginLeftCard from "../components/login/LoginLeftCard";
import LoginRightCard from "../components/login/LoginRightCard";
import "./styles/Login.css";
import Seo from "../seo/Seo";

function Login() {
  return(
    <div className="login-container">
      <Seo title="Log In" description="Log in to your Eagle Store account to see your orders and wishlist." />
      <div className="login-card-container">
        <LoginLeftCard/>
        <LoginRightCard/>
      </div>
    </div>
  )
}

export default Login;