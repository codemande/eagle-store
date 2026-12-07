import { useContext } from "react";
import Header from "../components/Header";
import SideMenu from "./component/SideMenu";
import { Link } from "react-router-dom";
import "../pages/styles/pages-section.css";
import "./user.css";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";
import AuthContext from "../context/AuthContext";
import Seo from "../seo/Seo";

function Account() {

  const { user } = useContext(AuthContext);

  return(
    <div>
      <Seo title="My Account" description="Your Eagle Store account details." noindex />
      <header className="pages-header" style={{backgroundImage: "url(/account-header.jpg)"}}>
        <div className="pages-header-overlay">
          <Header/>
          <div className="pages-title-container">
            <h1>ACCOUNT</h1>
            <p>Hey {user.fullname}! Your account, your rules</p>
          </div>
        </div>
      </header>
      <div className="user-container">
        <SideMenu/>

        <div className="user-second-container">

          <div className="user-second-header">
            <p>Account Overview</p>
          </div>
          <hr />
          <div className="user-details">

            <div className="user-second-top-card">
              <div className="user-detail-card">
                <div className="user-detail-header">Account Name</div>
                <hr />
                <div className="user-detail-info"> {user.fullname} </div>
              </div>
              <div className="user-detail-card">
                <div className="user-detail-header">Email Address</div>
                <hr />
                <div className="user-detail-info"> {user.email} </div>
              </div>
            </div>

            <div className="user-second-top-card">

              <div className="user-detail-card">
                <div className="user-detail-header">Phone Number</div>
                <hr />
                <div className="user-detail-info"> {user.phone} </div>
              </div>
              <div className="user-detail-card">
                <div className="user-detail-header">Address Book</div>
                <hr />
                <div className="user-detail-info user-detail-muted">
                  You add your delivery address at checkout, and each order keeps its own copy.{" "}
                  <Link to="/orders" className="user-detail-link">See your orders</Link>
                </div>
              </div>
            </div>
            
          </div>
        </div>
      </div>
      <HomeDivider2/>
      <Footer/>
    </div>
  )
}

export default Account;