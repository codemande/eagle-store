import { AdminRoute } from "../context/AdminRoute";
import AdminLayout from "../admin/components/AdminLayout";
import Seo from "../seo/Seo";

function Admin() {
  return (
    <AdminRoute>
      <Seo title="Admin Dashboard" description="Eagle Store admin dashboard." noindex />
      <AdminLayout />
    </AdminRoute>
  );
}

export default Admin;
