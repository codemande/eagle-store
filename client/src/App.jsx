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
import Wishlist from "./pages/Wishlist";
import DemoPayment from "./pages/DemoPayment";
import OrderSuccess from "./pages/OrderSuccess";
import MyOrders from "./pages/MyOrders";
import OrderDetail from "./pages/OrderDetail";
import AdminOverview from "./admin/pages/AdminOverview";
import AdminProducts from "./admin/pages/AdminProducts";
import AdminProductForm from "./admin/pages/AdminProductForm";
import AdminOrders from "./admin/pages/AdminOrders";

function App() {

  return (
    
    <Routes>
      <Route path="/" element={<Home/>} />
      <Route path="/shop" element={<Shop/>} />
      <Route path="/product/:slug" element={<Product/>} />
      <Route path="/about" element={<About/>} />
      <Route path="/contact" element={<Contact/>} />
      <Route path="/cart" element={<Cart/>} />
      {/* Wishlist: guests (saved in the browser) and members (saved to the account) */}
      <Route path="/wishlist" element={<Wishlist/>} />
      <Route path="/checkout" element={<Checkout/>} />
      <Route path="/thank-you" element={<ThankYou/>} />
      <Route path="/login" element={<Login/>} />
      <Route path="/signup" element={<SignUp/>} />
      {/* Admin dashboard: admins only (Admin checks the role) */}
      <Route path="/admin" element={<Admin/>}>
        <Route index element={<AdminOverview/>} />
        <Route path="products" element={<AdminProducts/>} />
        <Route path="products/new" element={<AdminProductForm/>} />
        <Route path="products/:id/edit" element={<AdminProductForm/>} />
        <Route path="orders" element={<AdminOrders/>} />
        <Route path="*" element={<NotFound/>} />
      </Route>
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
      {/* Checkout payment and orders: members only */}
      <Route path="/checkout/pay/:id"
        element={
          <PrivateRoute>
            <DemoPayment />
          </PrivateRoute>
        }
      />
      <Route path="/order/success/:id"
        element={
          <PrivateRoute>
            <OrderSuccess />
          </PrivateRoute>
        }
      />
      <Route path="/orders"
        element={
          <PrivateRoute>
            <MyOrders />
          </PrivateRoute>
        }
      />
      <Route path="/orders/:id"
        element={
          <PrivateRoute>
            <OrderDetail />
          </PrivateRoute>
        }
      />
      {/* Any other address shows the 404 page. Keep this last. */}
      <Route path="*" element={<NotFound/>} />
    </Routes>
    
  )
}

export default App
