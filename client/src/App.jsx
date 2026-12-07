import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import TopProgress from "./components/loading/TopProgress";
import ServerWakeNotice from "./components/loading/ServerWakeNotice";
import PageLoader from "./components/loading/PageLoader";
import ScrollToTop from "./components/ScrollToTop";
import SupportChat from "./components/chat/SupportChat";
import './App.css'
import Home from './pages/Home'
import { PrivateRoute } from "./context/PrivateRoute";
import { FullAdminRoute } from "./context/FullAdminRoute";
import NotFound from "./pages/NotFound";
import { OrderSuccessLoading } from "./components/orders/OrderStates";

// Route-level code splitting; Home and NotFound stay in the main bundle.
const Shop = lazy(() => import("./pages/Shop"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Cart = lazy(() => import("./pages/Cart"));
const Checkout = lazy(() => import("./pages/Checkout"));
const Login = lazy(() => import("./pages/Login"));
const SignUp = lazy(() => import("./pages/SignUp"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const Admin = lazy(() => import("./pages/Admin"));
const Product = lazy(() => import("./pages/Product"));
const Account = lazy(() => import("./user/Account"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const DemoPayment = lazy(() => import("./pages/DemoPayment"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));
const MyOrders = lazy(() => import("./pages/MyOrders"));
const Messages = lazy(() => import("./pages/Messages"));
const OrderDetail = lazy(() => import("./pages/OrderDetail"));
const AdminOverview = lazy(() => import("./admin/pages/AdminOverview"));
const AdminProducts = lazy(() => import("./admin/pages/AdminProducts"));
const AdminProductForm = lazy(() => import("./admin/pages/AdminProductForm"));
const AdminOrders = lazy(() => import("./admin/pages/AdminOrders"));
const AdminInbox = lazy(() => import("./admin/pages/AdminInbox"));
const AdminUsers = lazy(() => import("./admin/pages/AdminUsers"));

// Prefetch the other route chunks once the first page has rendered.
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

  // Admin pages share one key so the sidebar doesn't re-animate on navigation.
  const pageKey = location.pathname.startsWith("/admin") ? "admin" : location.pathname;

  return (
    <>
    <TopProgress />
    <ServerWakeNotice />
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
      {/* Wishlist (guests and members) */}
      <Route path="/wishlist" element={<Wishlist/>} />
      <Route path="/checkout" element={<Checkout/>} />
      <Route path="/login" element={<Login/>} />
      <Route path="/signup" element={<SignUp/>} />
      {/* Password reset */}
      <Route path="/forgot-password" element={<ForgotPassword/>} />
      <Route path="/reset-password/:token" element={<ResetPassword/>} />
      <Route path="/reset-password" element={<ResetPassword/>} />
      {/* Link from the sign-up email */}
      <Route path="/verify-email/:token" element={<VerifyEmail/>} />
      {/* Admin dashboard */}
      <Route path="/admin" element={<Admin/>}>
        <Route index element={<AdminOverview/>} />
        <Route path="products" element={<AdminProducts/>} />
        <Route path="products/new" element={<AdminProductForm/>} />
        <Route path="products/:id/edit" element={<AdminProductForm/>} />
        <Route path="orders" element={<AdminOrders/>} />
        <Route path="inbox" element={<AdminInbox/>} />
        <Route path="users" element={<FullAdminRoute><AdminUsers/></FullAdminRoute>} />
        <Route path="*" element={<NotFound/>} />
      </Route>
      <Route path="/account" 
        element={
          <PrivateRoute>
            <Account />
          </PrivateRoute>
        }
      />
      <Route path="/profile" element={<Navigate to="/account" replace />} />
      {/* Payment and orders (members only) */}
      <Route path="/checkout/pay/:id"
        element={
          <PrivateRoute>
            <DemoPayment />
          </PrivateRoute>
        }
      />
      {/* Stripe returns here with a full page load, so the sign-in check and
          the page code show the success page's own skeleton, not a spinner. */}
      <Route path="/order/success/:id"
        element={
          <PrivateRoute fallback={<OrderSuccessLoading />}>
            <Suspense fallback={<OrderSuccessLoading />}>
              <OrderSuccess />
            </Suspense>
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
      <Route path="/messages"
        element={
          <PrivateRoute>
            <Messages />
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
      {/* Catch-all 404: keep last */}
      <Route path="*" element={<NotFound/>} />
    </Routes>
    </div>
    </Suspense>
    <SupportChat />
    </>
  )
}

export default App
