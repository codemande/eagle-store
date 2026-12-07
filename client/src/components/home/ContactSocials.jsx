import FacebookIcon from '@mui/icons-material/Facebook';
import YouTubeIcon from '@mui/icons-material/YouTube';
import PinterestIcon from '@mui/icons-material/Pinterest';
import XIcon from '@mui/icons-material/X';
import InstagramIcon from '@mui/icons-material/Instagram';
import { SOCIAL_LINKS, socialLabel } from "../../config/store";

import "./styles/ContactSocials.css"
import "../styles/SocialTooltip.css";

const ICONS = { facebook: FacebookIcon, youtube: YouTubeIcon, pinterest: PinterestIcon, x: XIcon, instagram: InstagramIcon };
const ORDER = ["facebook", "youtube", "pinterest", "x", "instagram"];
const SOCIALS = ORDER.map((id) => SOCIAL_LINKS.find((social) => social.id === id)).filter(Boolean);

function ContactSocials() {
  return(
    <div className='contactSocials-container'>
      <h2>Follow us @Eagle Store</h2>
      <ul className="contactSocials-list" aria-label="Eagle Store on social media">
        {SOCIALS.map((social) => {
          const Icon = ICONS[social.id];
          const label = socialLabel(social);
          const icon = <Icon style={{fontSize: 35}} aria-hidden="true" />;
          return (
            <li key={social.id} className="contactSocials-icon">
              {social.url ? (
                <a href={social.url} target="_blank" rel="noopener noreferrer"
                  className="es-social-tip es-social-tip--below" aria-label={label} data-tip={label}>
                  {icon}
                </a>
              ) : (
                // Not a link yet: focusable so keyboard users get the tooltip too.
                <span className="es-social-tip es-social-tip--below" role="img" tabIndex={0} aria-label={label} data-tip={label}>
                  {icon}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  )
}

export default ContactSocials;
