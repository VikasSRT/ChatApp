import axios from "axios";
import { jwtDecode } from "jwt-decode";
import React, { createContext, useContext, useEffect, useState } from "react";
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
