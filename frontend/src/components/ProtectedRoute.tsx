// src/components/ProtectedRoute.tsx
import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import useAccountActivity from "../hooks/useAccountActivity";
import Spinner from "./Spinner";

// Компонент для защиты маршрутов
// Требует, чтобы пользователь был аутентифицирован для доступа к вложенным маршрутам (Outlet)
const ProtectedRoute: React.FC = () => {
  const { isAuthenticated, loading, token } = useAuth();
  useAccountActivity(isAuthenticated && !loading ? token : null);

  // Пока загружается состояние аутентификации, ничего не рендерим или показываем спиннер
  if (loading) {
    return (
      <div className="ui-skeleton-delayed flex flex-1 justify-center items-center">
        <Spinner size="lg" />
      </div>
    );
  }

  // Если пользователь не аутентифицирован, перенаправляем его на страницу входа
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Если пользователь аутентифицирован, рендерим вложенные маршруты
  return (
    <div className="ui-fade-in w-full flex-1">
      <Outlet />
    </div>
  );
};

export default ProtectedRoute;
