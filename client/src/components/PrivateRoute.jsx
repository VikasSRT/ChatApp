import { useAuth } from "@/context/AuthContext";
import { jwtDecode } from "jwt-decode";
import React from "react";
import { Navigate } from "react-router-dom";

const PrivateRoute = ({ children }) => {
  const { token } = useAuth();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  let decoded = null;
  try {
    decoded = jwtDecode(token);
  } catch {
    decoded = null;
  }

  const currentTime = new Date().getTime() / 1000;
  if (!decoded?.exp || decoded.exp < currentTime) {
    return <Navigate to="/login" replace />;
  }

  return <div>{children}</div>;
};

export default PrivateRoute;
