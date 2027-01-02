import { lazy, Suspense } from "react";
import { createBrowserRouter } from "react-router-dom";
import { RouterProvider } from "react-router";
import PrivateRoute from "./components/PrivateRoute";
import PublicRoute from "./components/PublicRoute";
import { ThemeProvider } from "./context/ThemeContext";

const Home = lazy(() => import("./pages/Home"));
const LoginForm = lazy(() =>
  import("./pages/LoginForm").then((module) => ({ default: module.LoginForm })),
);
const RegistrationForm = lazy(() =>
  import("./pages/RegistrationForm").then((module) => ({
    default: module.RegistrationForm,
  })),
);

const PageLoading = () => (
  <div className="flex min-h-screen items-center justify-center text-sm text-gray-500">
    Loading...
  </div>
);

const router = createBrowserRouter([
  {
    path: "/",
    element: (
      <Suspense fallback={<PageLoading />}>
        <PrivateRoute>
          <Home />
        </PrivateRoute>
      </Suspense>
    ),
  },
  {
    path: "/login",
    element: (
      <Suspense fallback={<PageLoading />}>
        <PublicRoute>
          <LoginForm />
        </PublicRoute>
      </Suspense>
    ),
  },
  {
    path: "/signup",
    element: (
      <Suspense fallback={<PageLoading />}>
        <PublicRoute>
          <RegistrationForm />
        </PublicRoute>
      </Suspense>
    ),
  },
]);

const App = () => {
  return (
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  );
};

export default App;
