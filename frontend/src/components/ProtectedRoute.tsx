import { Navigate } from "react-router-dom";
import { useAuth } from "@/store/auth";

export default function ProtectedRoute({ children }: { children: JSX.Element }) {
  const isLogin = useAuth((s) => s.isLogin);

  // Not logged in → send to login page
  if (!isLogin) {
    return <Navigate to="/login" replace />;
  }

  // ✔ Logged in → allow access
  return children;
}
