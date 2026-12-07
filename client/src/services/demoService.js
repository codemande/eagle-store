import apiClient from "./apiClient";

const DEMO_PATH = "/api/v1/auth/demo-login";

// Is the "Try the admin demo" button switched on (ENABLE_DEMO_ADMIN on the server)?
export const getDemoStatus = async () => {
  try {
    const res = await apiClient.get(DEMO_PATH);
    return Boolean(res.data?.data?.enabled);
  } catch {
    return false;
  }
};

// Logs in as the shared read-only demo admin. Resolves to the user object.
export const startDemoSession = async () => {
  try {
    const res = await apiClient.post(DEMO_PATH, {});
    return { ok: true, user: res.data.data.user, message: res.data.message };
  } catch (error) {
    return {
      ok: false,
      message:
        error.response?.data?.message ||
        (error.response ? "The admin demo isn't available right now." : "Can't reach the server. Please try again in a moment."),
    };
  }
};
