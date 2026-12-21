// client/src/components/RoleGuard.jsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { getRole } from '../lib/role';

export default function RoleGuard({ role, children }) {
  const current = getRole();
  if (!current) return <Navigate to="/" replace />;
  if (current !== role) return <Navigate to={`/${current}`} replace />;
  return children;
}