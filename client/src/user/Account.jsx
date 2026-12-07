import { useContext } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Heart, KeyRound, Package, ShieldAlert, UserRound } from "lucide-react";
import PageHero from "../components/orders/PageHero";
import SideMenu from "./component/SideMenu";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";
import AuthContext from "../context/AuthContext";
import { isDemoAdmin } from "../context/roles";
import ProfileDetailsForm from "../components/profile/ProfileDetailsForm";
import ChangePasswordForm from "../components/profile/ChangePasswordForm";
import { initialsOf, memberSince } from "../components/profile/profileFormat";
import "./user.css";
import "../components/orders/Orders.css";
import "../components/auth/Auth.css";
import "../components/profile/Profile.css";
import Seo from "../seo/Seo";

// Profile page (/account and /profile).
function Account() {
  const { user } = useContext(AuthContext);
  const since = memberSince(user?.createdAt);
  const firstName = user.fullname.split(" ")[0];

  return (
    <div>
      <Seo title="My Profile" description="Your Eagle Store profile." noindex />
      <PageHero image="/account-header.jpg" kicker="ACCOUNT" title={`Hey ${firstName}! Your account, your rules`} />

      <div className="user-container orders-layout">
        <SideMenu />

        <main className="user-second-container profile-page">
          <div className="user-second-header">
            <h2 className="profile-title">My Profile</h2>
          </div>
          <hr />

          <div className="profile-body">
            {isDemoAdmin(user) && (
              <div className="profile-demo" role="note">
                <ShieldAlert size={20} aria-hidden="true" />
                <p>This is the shared admin demo, so it's read-only. You can try the forms, but changes aren't saved.</p>
              </div>
            )}

            <section className="profile-card profile-summary" aria-label="Account summary">
              <div className="profile-avatar" aria-hidden="true">{initialsOf(user.fullname)}</div>
              <div className="profile-summary-text">
                <p className="profile-name">{user.fullname}</p>
                <p className="profile-email">{user.email}</p>
                {since && (
                  <p className="profile-since">
                    <CalendarDays size={15} aria-hidden="true" /> Member since {since}
                  </p>
                )}
              </div>
              <nav className="profile-links" aria-label="Account shortcuts">
                <Link to="/orders" className="profile-link"><Package size={17} aria-hidden="true" /> My orders</Link>
                <Link to="/wishlist" className="profile-link"><Heart size={17} aria-hidden="true" /> Wishlist</Link>
              </nav>
            </section>

            <section className="profile-card" aria-labelledby="profile-details-title">
              <div className="profile-card-head">
                <span className="profile-card-icon" aria-hidden="true"><UserRound size={18} /></span>
                <div>
                  <h3 id="profile-details-title">Personal details</h3>
                  <p>Your name, phone and the address we deliver to.</p>
                </div>
              </div>
              <ProfileDetailsForm />
            </section>

            <section className="profile-card" aria-labelledby="profile-password-title">
              <div className="profile-card-head">
                <span className="profile-card-icon" aria-hidden="true"><KeyRound size={18} /></span>
                <div>
                  <h3 id="profile-password-title">Change password</h3>
                  <p>Use a password you don't use anywhere else.</p>
                </div>
              </div>
              <ChangePasswordForm />
            </section>
          </div>
        </main>
      </div>

      <HomeDivider2 />
      <Footer />
    </div>
  );
}

export default Account;
