import { FaFacebook, FaInstagram, FaYoutube } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import { Link } from "react-router-dom";
import ChatButton from "./chat/ChatButton";
import { SOCIAL_LINKS, socialLabel } from "../config/store";
import './styles/Footer.css';
import './styles/SocialTooltip.css';

const FOOTER_ICONS = { facebook: FaFacebook, instagram: FaInstagram, youtube: FaYoutube, x: FaXTwitter };
const FOOTER_SOCIALS = SOCIAL_LINKS.filter((social) => FOOTER_ICONS[social.id]);

// Icons without a url render as tooltips instead of links.
function stayOnPage(event, social) {
  if (!social.url) event.preventDefault();
}

function Footer() {
  const year = new Date().getFullYear();

  return(
    <div className="footer-container">
      <div className="footer-content">

        <div className="footer-content-top">
          <Link to="/" className="footer-logo-container">
            <img className="footer-logo" src="/plant-logo.png" alt="Eagle Store logo" loading="lazy" decoding="async" width="256" height="256" />
            <h1 className="footer-brand-name"> EAGLE STORE </h1>
          </Link>

          <ul className="footer-pages-links">
            <li><Link to="/">Home</Link></li>
            <li><Link to="/shop">Shop</Link></li>
            <li><Link to="/about">About</Link></li>
            <li><Link to="/contact">Contact</Link></li>
            <li><ChatButton className="footer-chat-link">Write to us</ChatButton></li>
          </ul>

          <ul className="footer-socials-container" aria-label="Eagle Store on social media">
            {FOOTER_SOCIALS.map((social) => {
              const Icon = FOOTER_ICONS[social.id];
              const label = socialLabel(social);
              return (
                <li key={social.id}>
                  <a
                    href={social.url || "#"}
                    className="es-social-tip"
                    aria-label={label}
                    data-tip={label}
                    onClick={(event) => stayOnPage(event, social)}
                    {...(social.url ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  >
                    <Icon aria-hidden="true" />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        <hr />

        <div className="footer-copyright">
          Copyright &copy; {year} JasontheUgoh for Eagle Store
        </div>
      </div>
    </div>
  )
}

export default Footer;