import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Route guard component.
 * Redirects unauthenticated users to login (/).
 * Optionally restricts access to specific roles (e.g., ['agent', 'admin']).
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const { token, role } = useAuth();

  if (!token) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return (
      <div className="container">
        <div className="card">
          <h2>Access Denied</h2>
          <p style={{ marginTop: '0.5rem', color: '#64748b' }}>
            You do not have permission to view this page. Required role: {allowedRoles.join(' or ')}.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
