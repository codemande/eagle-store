import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import TopProgress from "./components/loading/TopProgress";
import PageLoader from "./components/loading/PageLoader";
import ScrollToTop from "./components/ScrollToTop";
import './App.css'
import Home from './pages/Home'
import { PrivateRoute } from "./context/PrivateRoute";
import NotFound from "./pages/NotFound";

// Pages load on demand, so the first visit downloads less code.
// The home page and 404 page stay in the main bundle.
const Shop = lazy(() => import("./pages/Shop"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Cart = lazy(() => import("./pages/Cart"));
const Checkout = lazy(() => import("./pages/Checkout"));
const ThankYou = lazy(() => import("./pages/ThankYou"));
const Login = lazy(() => import("./pages/Login"));
const SignUp = lazy(() => import("./pages/SignUp"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Admin = lazy(() => import("./pages/Admin"));
const User = lazy(() => import("./pages/User"));
const Dashboard = lazy(() => import("./users/Dashboard"));
const Product = lazy(() => import("./pages/Product"));
const Account = lazy(() => import("./user/Account"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const DemoPayment = lazy(() => import("./pages/DemoPayment"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));
const MyOrders = lazy(() => import("./pages/MyOrders"));
const OrderDetail = lazy(() => import("./pages/OrderDetail"));
const AdminOverview = lazy(() => import("./admin/pages/AdminOverview"));
const AdminProducts = lazy(() => import("./admin/pages/AdminProducts"));
const AdminProductForm = lazy(() => import("./admin/pages/AdminProductForm"));
const AdminOrders = lazy(() => import("./admin/pages/AdminOrders"));

// After the first page is shown, quietly fetch the code for the other
// pages so moving around later is instant.
const PRELOAD = [
  () => import("./pages/Shop"), () => import("./pages/Product"), () => import("./pages/Cart"),
  () => import("./pages/Checkout"), () => import("./pages/About"), () => import("./pages/Contact"),
  () => import("./pages/Login"), () => import("./pages/SignUp"), () => import("./pages/Wishlist"),
  () => import("./pages/MyOrders"), () => import("./pages/OrderDetail"), () => import("./user/Account"),
];

function usePreloadPages() {
  useEffect(() => {
    const idle = window.requestIdleCallback || ((fn) => window.setTimeout(fn, 1500));
    const id = idle(() => PRELOAD.forEach((load) => load().catch(() => {})));
    return () => (window.cancelIdleCallback || window.clearTimeout)(id);
  }, []);
}

function App() {
  const location = useLocation();
  usePreloadPages();

  // Each page fades in. Admin pages share one key so the admin sidebar
  // doesn't fade on every click inside the dashboard.
  const pageKey = location.pathname.startsWith("/admin") ? "admin" : location.pathname;

  return (
    <>
    <TopProgress />
    <ScrollToTop />
    <Suspense fallback={<PageLoader />}>
    <div className="es-page" key={pageKey}>
    <Routes location={location}>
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
      {/* Password reset: the email links to /reset-password/<token> */}
      <Route path="/forgot-password" element={<ForgotPassword/>} />
      <Route path="/reset-password/:token" element={<ResetPassword/>} />
      <Route path="/reset-password" element={<ResetPassword/>} />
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
    </div>
    </Suspense>
    </>
  )
}

export default App
