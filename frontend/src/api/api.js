import axios from "axios";

const AUTH_PUBLIC_ROUTES = [
  "/login",
  "/register",
  "/verify-otp",
  "/resend-otp",
  "/forgot-password",
  "/reset-password",
  "/refresh",
  "/logout",
];

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    (import.meta.env.MODE === "production" ? "/api" : "http://localhost:3000/api"),
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

let refreshPromise = null;

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("accessToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config || {};
    const requestUrl = originalRequest.url || "";
    const isAuthRequest = AUTH_PUBLIC_ROUTES.some((route) => requestUrl.includes(route));

    if (error.response?.status === 401 && !isAuthRequest && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = api.get("/refresh").finally(() => {
            refreshPromise = null;
          });
        }

        const refreshResponse = await refreshPromise;
        const nextToken = refreshResponse.data?.accessToken;

        if (nextToken) {
          localStorage.setItem("accessToken", nextToken);
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${nextToken}`;
          return api(originalRequest);
        }
      } catch {
        localStorage.removeItem("accessToken");
        const onPublicAuthPage = ["/login", "/register", "/verify-otp", "/forgot-password"].some(
          (path) => window.location.pathname.startsWith(path),
        );
        if (!onPublicAuthPage) {
          window.location.href = "/login";
        }
      }
    }

    return Promise.reject(error);
  },
);

export function getApiErrorMessage(err, fallback = "Something went wrong.") {
  const details = err?.response?.data?.error;
  if (Array.isArray(details) && details.length > 0) {
    return details.join(". ");
  }
  return err?.response?.data?.message || fallback;
}

export default api;
