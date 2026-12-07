import { useContext } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import AuthContext from "../../context/AuthContext";
import { FaRegUser, FaRegEnvelope } from "react-icons/fa";
import { LiaBoxOpenSolid } from "react-icons/lia";
import { LayoutDashboard, Heart } from "lucide-react";
import "./SideMenu.css";
import { canViewAdmin } from "../../context/roles";
import useMyUnreadCount from "../../context/useMyUnreadCount";

function SideMenu() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const unread = useMyUnreadCount();

  async function handleLogout(event) {
    event.preventDefault();
    // Navigate home first so the members-only page doesn't redirect to /login.
    navigate("/");
    await logout();
  }

  return(
    <div className="sideMenu-container">

      <NavLink to="/account" className={({ isActive }) => isActive ? "sideMenu-container-item active" : "sideMenu-container-item"}>
        <div>
          <FaRegUser className="sideMenu-container-icon"/> 
          <span className="sideMenu-container-title">My Eagle Account</span>
        </div>
      </NavLink>

      <NavLink to="/orders" className={({ isActive }) => isActive ? "sideMenu-container-item active" : "sideMenu-container-item"}>
        <div>
          <LiaBoxOpenSolid className="sideMenu-container-icon" /> 
          <span className="sideMenu-container-title">Orders</span>
        </div>
      </NavLink>

      <NavLink to="/wishlist" className={({ isActive }) => isActive ? "sideMenu-container-item active" : "sideMenu-container-item"}>
        <div>
          <Heart size={18} strokeWidth={1.75} className="sideMenu-container-icon" aria-hidden="true" />
          <span className="sideMenu-container-title">Wishlist</span>
        </div>
      </NavLink>

      <NavLink to="/messages" className={({ isActive }) => isActive ? "sideMenu-container-item active" : "sideMenu-container-item"}>
        <div>
          <FaRegEnvelope className="sideMenu-container-icon" />
          <span className="sideMenu-container-title">Inbox</span>
          {unread > 0 && <span className="sideMenu-count" aria-label={`${unread} unread`}>{unread}</span>}
        </div>
      </NavLink>

      {canViewAdmin(user) && (
        <NavLink to="/admin" className="sideMenu-container-item">
          <div>
            <LayoutDashboard size={18} strokeWidth={1.75} className="sideMenu-container-icon" aria-hidden="true" />
            <span className="sideMenu-container-title">Admin dashboard</span>
          </div>
        </NavLink>
      )}

      <hr />

      <div className="sideMenu-container-item">
        <NavLink to="/" className="sideMenu-container-link" onClick={handleLogout}>Logout</NavLink>
      </div>
    </div>
  )
}

export default SideMenu;