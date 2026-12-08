import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

const SESSION_KEY = 'swiftparcel_auth';

/**
 * AuthProvider manages authentication state (customer, token, role)
 * and exposes login() and logout() helpers to the component tree.
 */
export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      return saved ? JSON.parse(saved) : { customer: null, token: null, role: null };
    } catch {
      return { customer: null, token: null, role: null };
    }
  });

  /**
   * Stores authenticated user details and JWT token after successful login/register.
   */
  const login = (customerData, jwtToken) => {
    const nextAuth = {
      customer: customerData,
      token: jwtToken,
      role: customerData?.role || null,
    };
    setAuth(nextAuth);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextAuth));
  };

  /**
   * Clears authentication state and removes session data.
   */
  const logout = () => {
    setAuth({ customer: null, token: null, role: null });
    sessionStorage.removeItem(SESSION_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        customer: auth.customer,
        token: auth.token,
        role: auth.role,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
