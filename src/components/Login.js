import { useState } from 'react';
import axios from 'axios';

const Login = ({ onLogin }) => {
  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const handleLogin = async (event) => {
    event.preventDefault();
    setNotice('');

    if (!email.trim() || !password) {
      setNotice('Please enter your email and password.');
      return;
    }

    if (mode === 'signup') {
      if (!name.trim()) {
        setNotice('Please enter your full name.');
        return;
      }

      if (password.length < 8) {
        setNotice('Use at least 8 characters.');
        return;
      }

      if (password !== confirmPassword) {
        setNotice('Passwords do not match.');
        return;
      }
    }

    setBusy(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      const response = mode === 'signup'
        ? await axios.post('http://localhost:5000/register', {
          name: name.trim(),
          email: cleanEmail,
          password
        })
        : await axios.post('http://localhost:5000/login', {
          email: cleanEmail,
          password
        });

      onLogin(response.data.user);
      setName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setNotice('');
    } catch (error) {
      setNotice(
        error.response?.data?.message ||
        'Could not reach the ATHLYX backend at http://localhost:5000.'
      );
    } finally {
      setBusy(false);
    }
  };

  const changeMode = (newMode) => {
    setMode(newMode);
    setNotice('');
  };

  return (
    <div className="auth-login">
      <div className="auth-tabs">
        <button
          type="button"
          className={mode === 'signin' ? 'active' : ''}
          onClick={() => changeMode('signin')}
        >
          Sign In
        </button>
        <button
          type="button"
          className={mode === 'signup' ? 'active' : ''}
          onClick={() => changeMode('signup')}
        >
          Sign Up
        </button>
      </div>

      <h3>{mode === 'signin' ? 'Welcome Back' : 'Create Your Profile'}</h3>

      <form onSubmit={handleLogin}>
        {mode === 'signup' && (
          <>
            <label htmlFor="auth-name">Full Name</label>
            <input
              id="auth-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </>
        )}

        <label htmlFor="auth-email">Email Address</label>
        <input
          id="auth-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />

        <label htmlFor="auth-password">Password</label>
        <input
          id="auth-password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />

        {mode === 'signup' && (
          <>
            <label htmlFor="auth-confirm">Confirm Password</label>
            <input
              id="auth-confirm"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </>
        )}

        <button className="auth-submit" type="submit" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'signin' ? 'Confirm' : 'Create Profile'}
        </button>
      </form>

      {notice && <p className="auth-notice" role="alert">{notice}</p>}

      <p className="auth-demo-note">
        Sign in to save your favorite sports and matches to your ATHLYX account.
      </p>
    </div>
  );
};

export default Login;
