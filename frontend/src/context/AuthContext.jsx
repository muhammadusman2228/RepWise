import { useCallback, useEffect, useState } from "react";
import api from "../api/api.js";
import { AuthContext } from "./auth-context.js";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("accessToken"));
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("accessToken")));

  const clearSession = useCallback(() => {
    localStorage.removeItem("accessToken");
    setToken(null);
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/logout");
    } catch {
      // Best-effort cookie clear even if offline
    }
    clearSession();
  }, [clearSession]);

  useEffect(() => {
    const savedToken = localStorage.getItem("accessToken");
    if (!savedToken) return undefined;

    let active = true;

    const loadUser = async () => {
      try {
        const response = await api.get("/me");
        if (active) {
          setUser(response.data.user);
        }
      } catch (err) {
        console.error("Session expired or invalid token", err);
        if (active) {
          localStorage.removeItem("accessToken");
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadUser();
    return () => {
      active = false;
    };
  }, []);

  const completeOtpAuth = useCallback((accessToken, userProfile) => {
    if (accessToken) {
      localStorage.setItem("accessToken", accessToken);
      setToken(accessToken);
    }
    if (userProfile) {
      setUser(userProfile);
    }
  }, []);

  const login = async (email, password) => {
    const response = await api.post("/login", { email, password });
    const { accessToken, user: loggedInUser } = response.data;

    if (loggedInUser) {
      completeOtpAuth(accessToken, loggedInUser);
    } else {
      localStorage.setItem("accessToken", accessToken);
      setToken(accessToken);
      const profileResponse = await api.get("/me");
      setUser(profileResponse.data.user);
    }

    return response.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        logout,
        completeOtpAuth,
        isAuthenticated: Boolean(user),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
