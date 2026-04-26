import React, { useState, useEffect } from "react";
import { io } from "socket.io-client";
import api from "./api";
import "./styles.css";

import Sidebar from "./components/layout/Sidebar";
import Header from "./components/layout/Header";
import Login from "./components/Login";
import AdminDashboard from "./pages/AdminDashboard";
import UserWorkstation from "./pages/UserWorkstation";

export const socket = io("http://localhost:5000");

export default function App() {
  const [user, setUser] = useState(null);
  const [currentView, setCurrentView] = useState("dashboard");
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
  }, []);

  const handleLogin = async (email, password) => {
    const res = await api.post("/auth/login", { email, password });
    const loggedUser = res.data.user;
    localStorage.setItem("user", JSON.stringify(loggedUser));
    setUser(loggedUser);
    setCurrentView("dashboard");

    // Log LOGIN event to activity so it appears in history
    if (loggedUser.role !== "admin") {
      try {
        await api.post("/activity", {
          actionType: "LOGIN",
          loginTime: new Date().toISOString(),
          fileAccessCount: 0,
          filesCopied: 0,
          sensitiveInteractions: 0,
        });
      } catch (_) {}
    }
  };

  const handleLogout = async () => {
    // Log LOGOUT event before clearing session
    try {
      await api.post("/activity", {
        actionType: "LOGOUT",
        logoutTime: new Date().toISOString(),
        fileAccessCount: 0,
        filesCopied: 0,
        sensitiveInteractions: 0,
      });
    } catch (_) {}

    try {
      await api.post("/auth/logout");
    } catch (e) {
      // ignore
    }
    localStorage.removeItem("user");
    setUser(null);
  };

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar 
        currentView={currentView} 
        setCurrentView={setCurrentView} 
        onLogout={handleLogout}
        userRole={user.role}
        alertCount={alertCount}
      />
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
        <Header user={user} />
        <main className="flex-1 overflow-y-auto bg-background">
          {user.role === "admin" ? (
            <AdminDashboard 
              user={user} 
              onLogout={handleLogout} 
              socket={socket} 
              currentView={currentView}
              setAlertCount={setAlertCount}
            />
          ) : (
            <UserWorkstation 
              user={user} 
              onLogout={handleLogout} 
              socket={socket} 
              currentView={currentView}
            />
          )}
        </main>
      </div>
    </div>
  );
}
