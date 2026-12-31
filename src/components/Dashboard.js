import { useContext, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';

import NavBar from './NavBar.js';
import Footer from './Footer.js';
import SportContext from '../context/SportContext.js';

import Home from '../pages/Home.js';
import About from '../pages/About.js';
import Menu from '../pages/Menu.js';
import Contact from '../pages/Contact.js';
import Admin from '../pages/Admin.js';

const PageEffects = ({ path, title, children }) => {
  useEffect(() => {
    document.title = `ATHLYX | ${title}`;
    window.scrollTo(0, 0);
  }, [path, title]);

  return children;
};

const Dashboard = ({ user, authLoading, onLogin, onLogout, onUserUpdate }) => {
  const { refreshPrivateData, clearPrivateData } = useContext(SportContext);

  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (user) {
      refreshPrivateData(user);
    } else {
      clearPrivateData();
    }
  }, [user?.id, authLoading]);

  return (
    <div className="app-shell">
      <NavBar user={user} />

      <Routes>
        <Route
          path="/"
          element={
            <PageEffects path="/" title="Home">
              <Home
                user={user}
                authLoading={authLoading}
                onLogin={onLogin}
                onLogout={onLogout}
                onUserUpdate={onUserUpdate}
              />
            </PageEffects>
          }
        />

        <Route
          path="/about"
          element={
            <PageEffects path="/about" title="About">
              <About />
            </PageEffects>
          }
        />

        <Route
          path="/menu"
          element={
            <PageEffects path="/menu" title="Sports Menu">
              <Menu user={user} key={user ? user.email : 'guest'} />
            </PageEffects>
          }
        />

        <Route
          path="/menu/football"
          element={
            <PageEffects path="/menu/football" title="Sports Menu">
              <Menu initialSport="Football" user={user} key={user ? user.email : 'guest'} />
            </PageEffects>
          }
        />

        <Route
          path="/menu/basketball"
          element={
            <PageEffects path="/menu/basketball" title="Sports Menu">
              <Menu initialSport="Basketball" user={user} key={user ? user.email : 'guest'} />
            </PageEffects>
          }
        />

        <Route
          path="/menu/tennis"
          element={
            <PageEffects path="/menu/tennis" title="Sports Menu">
              <Menu initialSport="Tennis" user={user} key={user ? user.email : 'guest'} />
            </PageEffects>
          }
        />

        <Route
          path="/contact"
          element={
            <PageEffects path="/contact" title="Contact">
              <Contact />
            </PageEffects>
          }
        />

        <Route
          path="/admin"
          element={
            <PageEffects path="/admin" title="Admin">
              <Admin user={user} authLoading={authLoading} />
            </PageEffects>
          }
        />

        <Route
          path="*"
          element={
            <PageEffects path="*" title="Home">
              <Home
                user={user}
                authLoading={authLoading}
                onLogin={onLogin}
                onLogout={onLogout}
                onUserUpdate={onUserUpdate}
              />
            </PageEffects>
          }
        />
      </Routes>

      <Footer />
    </div>
  );
};

export default Dashboard;
