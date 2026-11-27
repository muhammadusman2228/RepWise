import { useCallback, useEffect, useState } from "react";
import api from "../api/api.js";
import { AuthContext } from "./auth-context.js";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem("accessToken"));
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem("accessToken");
    setToken(null);
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/logout");
    } catch {
      // Best-effort cookie clear even if network is offline
    }
    clearSession();
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    const loadUser = async () => {
      if (!token) {
        if (active) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        const response = await api.get("/me");
        if (active) {
          setUser(response.data.user);
        }
      } catch (err) {
        console.error("Session expired or invalid token", err);
        if (active) {
          clearSession();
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
  }, [clearSession, token]);

  const login = async (email, password) => {
    const response = await api.post("/login", { email, password });
    const accessToken = response.data.accessToken;

    localStorage.setItem("accessToken", accessToken);
    setToken(accessToken);

    const profileResponse = await api.get("/me");
    setUser(profileResponse.data.user);

    return response.data;
  };

  const completeOtpAuth = useCallback((accessToken, userProfile) => {
    if (accessToken) {
      localStorage.setItem("accessToken", accessToken);
      setToken(accessToken);
    }
    if (userProfile) {
      setUser(userProfile);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        logout,
        completeOtpAuth,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
