import axios from "axios";
import { jwtDecode } from "jwt-decode";
import React, { createContext, useContext, useEffect, useState } from "react";
import useChatStore from "@/stores/useChatStore";
const AuthContext = createContext();

const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => {
    const storedToken = localStorage.getItem("token");
    if (!storedToken) return null;

    try {
      const decoded = jwtDecode(storedToken);
      if (!decoded.exp || decoded.exp * 1000 <= Date.now()) {
        localStorage.removeItem("token");
        return null;
      }
      return storedToken;
    } catch {
      localStorage.removeItem("token");
      return null;
    }
  });
  let userData = null;

  if (!token) {
    userData = null;
  } else {
    try {
      userData = jwtDecode(token);
    } catch {
      userData = null;
    }
  }

  const tokenSetter = setToken;

  useEffect(() => {
    const handleUnauthorized = () => {
      useChatStore.getState().resetChatState();
      setToken(null);
    };
    globalThis.addEventListener?.("auth:unauthorized", handleUnauthorized);

    return () => {
      globalThis.removeEventListener?.("auth:unauthorized", handleUnauthorized);
    };
  }, []);

  useEffect(() => {
    if (!token) return undefined;

    try {
      const decoded = jwtDecode(token);
      if (!decoded.exp) return undefined;

      const remainingMilliseconds = decoded.exp * 1000 - Date.now();
      if (remainingMilliseconds <= 0) return undefined;

      const expiryTimer = globalThis.setTimeout(() => {
        useChatStore.getState().resetChatState();
        setToken(null);
      }, remainingMilliseconds);

      return () => globalThis.clearTimeout(expiryTimer);
    } catch {
      return undefined;
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common["Authorization"] = "Bearer " + token;
      localStorage.setItem("token", token);
    } else {
      delete axios.defaults.headers.common["Authorization"];
      localStorage.removeItem("token");
    }
  }, [token]);

  const contextValue = { token, tokenSetter, userData };

  return (
    <>
      <AuthContext.Provider value={contextValue}>
        {children}
      </AuthContext.Provider>
    </>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  return useContext(AuthContext);
};

export default AuthProvider;
