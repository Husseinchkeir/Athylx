import { useEffect, useState } from 'react';
import Dashboard from './components/Dashboard.js';
import { SportProvider } from './context/SportContext.js';

const App = () => {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem('athlyxUser');

      if (savedUser) {
        const parsedUser = JSON.parse(savedUser);

        if (parsedUser && parsedUser.id && parsedUser.name && parsedUser.email &&
            (parsedUser.role === 'admin' || parsedUser.role === 'user')) {
          setUser({
            id: parsedUser.id,
            name: parsedUser.name,
            email: parsedUser.email,
            role: parsedUser.role
          });
        } else {
          localStorage.removeItem('athlyxUser');
        }
      }
    } catch {
      try {
        localStorage.removeItem('athlyxUser');
      } catch {
        // Continue with a signed-out state if browser storage is unavailable.
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleLogin = (loginUser) => {
    const safeUser = {
      id: loginUser.id,
      name: loginUser.name,
      email: loginUser.email,
      role: loginUser.role
    };

    setUser(safeUser);

    try {
      localStorage.setItem('athlyxUser', JSON.stringify(safeUser));
    } catch {
      // Keep the user in React state if browser storage is unavailable.
    }
  };

  const handleLogout = () => {
    setUser(null);

    try {
      localStorage.removeItem('athlyxUser');
    } catch {
      // The React user state is still cleared.
    }
  };

  return (
    <SportProvider>
      <Dashboard
        user={user}
        authLoading={authLoading}
        onLogin={handleLogin}
        onLogout={handleLogout}
        onUserUpdate={handleLogin}
      />
    </SportProvider>
  );
};

export default App;
