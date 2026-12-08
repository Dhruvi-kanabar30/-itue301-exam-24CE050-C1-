import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Top navigation bar showing role-aware links and current user session controls.
 */
export default function NavBar() {
  const { customer, token, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <NavLink to={token ? '/my-parcels' : '/'} className="navbar-brand">
        Swift<span>Parcel</span>
      </NavLink>

      <div className="navbar-links">
        {!token && <NavLink to="/">Login / Register</NavLink>}
        {token && <NavLink to="/book">Book Parcel</NavLink>}
        {token && <NavLink to="/my-parcels">My Parcels</NavLink>}
        {token && (role === 'agent' || role === 'admin') && (
          <NavLink to="/agent">Agent Panel</NavLink>
        )}
      </div>

      {token && customer && (
        <div className="navbar-user">
          <span>{customer.name}</span>
          <span className="role-pill">{role}</span>
          <button type="button" className="btn btn-outline" onClick={handleLogout}>
            Logout
          </button>
        </div>
      )}
    </nav>
  );
}
