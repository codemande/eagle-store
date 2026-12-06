import Footer from "../components/Footer";
import Header from "../components/Header";
import HomeDivider2 from "../components/home/HomeDivider2";
import ShopProduct from "../components/home/ShopProduct";

import "./styles/pages-section.css";
import Seo from "../seo/Seo";

function Shop() {
  return(
    <div className="pages-header-container">
      <Seo title="Shop Plants" description="Browse every plant in the Eagle Store: indoor plants, outdoor plants and succulents. Filter by category and price, read reviews and order online." />
      <header className="pages-header">
        <div className="pages-header-overlay">
          <Header/>
          <div className="pages-title-container">
            <h1>SHOP</h1>
            <p>Let Us Beautify your Home</p>
          </div>
        </div>
      </header>
      <div>
        <ShopProduct/>
      </div>
      
      <HomeDivider2/>
      <Footer/>
    </div>
  )
}

export default Shop;