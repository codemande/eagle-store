import SignUpLeftCard from "../components/signUp/SignUpLeftCard";
import "./styles/Login.css";
import SignUpRightCard from "../components/signUp/SignUpRightCard";
import Seo from "../seo/Seo";

function SignUp() {
  return(
    <div className="login-container">
      <Seo title="Create an Account" description="Create a free Eagle Store account to save your wishlist and track your orders." />
      <div className="login-card-container">
        <SignUpLeftCard/>
        <SignUpRightCard/>
      </div>
    </div>
  )
}

export default SignUp;