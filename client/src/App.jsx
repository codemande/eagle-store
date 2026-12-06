import { Routes, Route } from "react-router-dom";
import './App.css'
import Home from './pages/Home'
import Shop from "./pages/Shop";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import ThankYou from "./pages/ThankYou";
import Login from "./pages/Login";
import SignUp from "./pages/SignUp";
import Admin from "./pages/Admin";
import User from "./pages/User";
import Dashboard from "./users/Dashboard";
import { PrivateRoute } from "./context/PrivateRoute";
import Product from "./pages/Product";
import Account from "./user/Account";
import NotFound from "./pages/NotFound";

function App() {

  return (
    
    <Routes>
      <Route path="/" element={<Home/>} />
      <Route path="/shop" element={<Shop/>} />
      <Route path="/product/:slug" element={<Product/>} />
      <Route path="/about" element={<About/>} />
      <Route path="/contact" element={<Contact/>} />
      <Route path="/cart" element={<Cart/>} />
      <Route path="/checkout" element={<Checkout/>} />
      <Route path="/thank-you" element={<ThankYou/>} />
      <Route path="/login" element={<Login/>} />
      <Route path="/signup" element={<SignUp/>} />
      <Route path="/admin" element={<Admin/>} />
      <Route path="/user" element={<User/>} />
      <Route path="/dashboard" 
        element={
          <PrivateRoute>
            <Dashboard />
          </PrivateRoute>
        }
      />
      <Route path="/account" 
        element={
          <PrivateRoute>
            <Account />
          </PrivateRoute>
        }
      />
      {/* Any other address shows the 404 page. Keep this last. */}
      <Route path="*" element={<NotFound/>} />
    </Routes>
    
  )
}

export default App
