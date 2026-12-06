import { AdminRoute } from "../context/AdminRoute";
import AdminLayout from "../admin/components/AdminLayout";
import Seo from "../seo/Seo";

// /admin and everything under it: admins only (see context/AdminRoute.jsx).
// The pages themselves live in src/admin/pages and are set up in App.jsx.
function Admin() {
  return (
    <AdminRoute>
      <Seo title="Admin Dashboard" description="Eagle Store admin dashboard." noindex />
      <AdminLayout />
    </AdminRoute>
  );
}

export default Admin;
