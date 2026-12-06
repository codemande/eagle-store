import Header from "../components/Header";
import ContactDetails from "../components/home/ContactDetails";
import ContactSocials from "../components/home/ContactSocials";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";

import "./styles/pages-section.css";
import Seo from "../seo/Seo";

function Contact() {
  return(
    <div className="pages-header-container">
      <Seo title="Contact Us" description="Questions about a plant or an order? Contact the Eagle Store team by email, phone or the contact form." />
      <header className="pages-header" style={{backgroundImage: "url(/images/contact/contact-page.jpg)"}}>
        <div className="pages-header-overlay">
          <Header/>
          <div className="pages-title-container">
            <h1>CONTACT US</h1>
            <p>Let’s Connect</p>
          </div>
        </div>
      </header>
      <ContactDetails/>
      <ContactSocials/>
      <HomeDivider2/>
      <Footer/>
    </div>
  )
}

export default Contact;