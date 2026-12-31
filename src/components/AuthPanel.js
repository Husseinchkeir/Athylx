import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api.js';
import Login from './Login.js';
import SportContext from '../context/SportContext.js';

const AuthPanel = ({ user, authLoading, onLogin, onLogout, onUserUpdate }) => {
  const {
    favorite,
    favoriteSports,
    removeFavoriteSport,
    privateDataError
  } = useContext(SportContext);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    password: ''
  });

  const beginProfileEdit = () => {
    setProfileForm({
      name: user.name,
      email: user.email,
      password: ''
    });
    setNotice('');
    setEditingProfile(true);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setBusy(true);
    setNotice('');

    const changes = {
      name: profileForm.name.trim(),
      email: profileForm.email.trim()
    };

    if (profileForm.password) {
      changes.password = profileForm.password;
    }

    const requestConfig = {
      headers: {
        'X-User-Id': user.id,
        'X-User-Role': user.role
      }
    };

    try {
      await api.put(`/users/${user.id}`, changes, requestConfig);
      const response = await api.get(`/users/${user.id}`, requestConfig);
      onUserUpdate(response.data);
      setEditingProfile(false);
      setNotice('Profile updated successfully.');
    } catch (error) {
      setNotice(
        error.response?.data?.message ||
        'Could not reach the ATHLYX backend at http://localhost:5000.'
      );
    } finally {
      setBusy(false);
    }
  };

  const removeFavorite = async (favoriteId) => {
    setBusy(true);
    setNotice('');

    try {
      await removeFavoriteSport(user, favoriteId);
    } catch (error) {
      setNotice(
        error.response?.data?.message ||
        'Could not reach the ATHLYX backend at http://localhost:5000.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section-card auth-section">
      <div className="auth-intro">
        <p className="eyebrow">JOIN ATHLYX</p>
        <h2>Your Sports. Your Space.</h2>
        <p>
          Create your ATHLYX profile, discover sports schedules and save
          your favorite matches.
        </p>
        <div className="auth-benefits">
          <p>✓ Choose your favorite sport</p>
          <p>✓ Explore sports schedules</p>
          <p>✓ Save your favorite matches</p>
        </div>
      </div>

      <div className="auth-content">
        {authLoading ? (
          <p className="muted">Restoring your ATHLYX profile…</p>
        ) : user ? (
          <div className="auth-welcome">
            <p className="eyebrow">PROFILE ACTIVE</p>
            <h3>Welcome, {user.name}! 👋</h3>
            <p>Your email: {user.email}</p>
            <p>Your favorite sport: <strong>{favorite}</strong></p>

            <Link className="auth-submit" to="/menu">
              Explore Matches →
            </Link>

            {editingProfile ? (
              <form onSubmit={saveProfile}>
                <label htmlFor="profile-name">Full Name</label>
                <input
                  id="profile-name"
                  type="text"
                  value={profileForm.name}
                  onChange={(event) => setProfileForm((current) => ({
                    ...current,
                    name: event.target.value
                  }))}
                  required
                />

                <label htmlFor="profile-email">Email Address</label>
                <input
                  id="profile-email"
                  type="email"
                  value={profileForm.email}
                  onChange={(event) => setProfileForm((current) => ({
                    ...current,
                    email: event.target.value
                  }))}
                  required
                />

                <label htmlFor="profile-password">New Password (optional)</label>
                <input
                  id="profile-password"
                  type="password"
                  value={profileForm.password}
                  onChange={(event) => setProfileForm((current) => ({
                    ...current,
                    password: event.target.value
                  }))}
                  minLength="8"
                />

                <button className="auth-submit" type="submit" disabled={busy}>
                  {busy ? 'Saving…' : 'Save Profile'}
                </button>
                <button
                  className="btn-secondary"
                  type="button"
                  onClick={() => setEditingProfile(false)}
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button type="button" className="btn-secondary" onClick={beginProfileEdit}>
                Edit Profile
              </button>
            )}

            <h4>Favorite Sports</h4>
            {favoriteSports.length === 0 ? (
              <p>No favorite sports saved yet.</p>
            ) : (
              <ul className="clean-list">
                {favoriteSports.map((item) => (
                  <li key={item.id}>
                    {item.name}
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => removeFavorite(item.id)}
                      disabled={busy}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {privateDataError && (
              <p className="auth-notice" role="alert">{privateDataError}</p>
            )}
            {notice && <p className="auth-notice" role="status">{notice}</p>}

            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                onLogout();
                setNotice('');
              }}
            >
              Sign Out
            </button>
          </div>
        ) : (
          <Login onLogin={onLogin} />
        )}
      </div>
    </section>
  );
};

export default AuthPanel;
