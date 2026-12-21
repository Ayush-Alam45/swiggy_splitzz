// client/src/App.jsx
import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import LoginView from './views/LoginView';
import RoleGuard from './components/RoleGuard';
import StudentShell from './shells/StudentShell';
import RestaurantShell from './shells/RestaurantShell';
import RiderShell from './shells/RiderShell';
import { getRole } from './lib/role';

function RootRedirect() {
  const role = getRole();
  if (!role) return <LoginView />;
  return <Navigate to={`/${role}`} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginView />} />
      <Route
        path="/student/*"
        element={
          <RoleGuard role="student">
            <StudentShell />
          </RoleGuard>
        }
      />
      <Route
        path="/restaurant/*"
        element={
          <RoleGuard role="restaurant">
            <RestaurantShell />
          </RoleGuard>
        }
      />
      <Route
        path="/rider/*"
        element={
          <RoleGuard role="rider">
            <RiderShell />
          </RoleGuard>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}