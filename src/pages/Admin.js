import { useContext, useEffect, useRef, useState } from 'react';
import api from '../api.js';
import SportContext from '../context/SportContext.js';

const emptySport = {
  name: '',
  category: '',
  description: ''
};

const getSportImageUrl = (image) => image
  ? `http://localhost:5000/uploads/${encodeURIComponent(image)}`
  : '';

const Admin = ({ user, authLoading }) => {
  const { sports, refreshSports } = useContext(SportContext);
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [sportForm, setSportForm] = useState(emptySport);
  const [sportImage, setSportImage] = useState(null);
  const [existingImage, setExistingImage] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const imageInput = useRef(null);
  const [editingSportId, setEditingSportId] = useState(null);
  const [userForm, setUserForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const requestConfig = {
    headers: {
      'X-User-Id': user?.id,
      'X-User-Role': user?.role
    }
  };

  useEffect(() => {
    if (sportImage) {
      const previewUrl = URL.createObjectURL(sportImage);
      setImagePreview(previewUrl);
      return () => URL.revokeObjectURL(previewUrl);
    }

    setImagePreview(getSportImageUrl(existingImage));
  }, [sportImage, existingImage]);

  const loadUsers = async () => {
    setUsersLoading(true);

    try {
      const response = await api.get('/users', requestConfig);
      setUsers(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setNotice({
        type: 'error',
        text: error.response?.data?.message ||
          'Could not reach the ATHLYX backend at http://localhost:5000.'
      });
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadUsers();
    }
  }, [user?.role]);

  const updateSportField = (event) => {
    const { name, value } = event.target;
    setSportForm((current) => ({ ...current, [name]: value }));
  };

  const saveSport = async (event) => {
    event.preventDefault();
    setBusy(true);
    setNotice(null);

    const formData = new FormData();
    formData.append('name', sportForm.name);
    formData.append('category', sportForm.category);
    formData.append('description', sportForm.description);

    if (sportImage) {
      formData.append('image', sportImage);
    }

    try {
      if (editingSportId) {
        await api.put(`/sports/${editingSportId}`, formData, requestConfig);
      } else {
        await api.post('/sports', formData, requestConfig);
      }

      await refreshSports();
      setSportForm(emptySport);
      setEditingSportId(null);
      setSportImage(null);
      setExistingImage(null);
      if (imageInput.current) {
        imageInput.current.value = '';
      }
      setNotice({ type: 'success', text: 'Sport saved successfully.' });
    } catch (error) {
      setNotice({
        type: 'error',
        text: error.response?.data?.message ||
          'Could not save the sport. Check that the backend is running.'
      });
    } finally {
      setBusy(false);
    }
  };

  const editSport = (sport) => {
    setEditingSportId(sport.id);
    setSportForm({
      name: sport.name || '',
      category: sport.category || '',
      description: sport.description || ''
    });
    setSportImage(null);
    setExistingImage(sport.image || null);
    if (imageInput.current) {
      imageInput.current.value = '';
    }
    setNotice(null);
  };

  const deleteSport = async (sportId) => {
    setBusy(true);
    setNotice(null);

    try {
      await api.delete(`/sports/${sportId}`, requestConfig);
      await refreshSports();
      setNotice({ type: 'success', text: 'Sport deleted successfully.' });
    } catch (error) {
      setNotice({
        type: 'error',
        text: error.response?.data?.message ||
          'Could not delete the sport. Check that the backend is running.'
      });
    } finally {
      setBusy(false);
    }
  };

  const editUser = (item) => {
    setUserForm({
      id: item.id,
      name: item.name,
      email: item.email,
      role: item.role,
      password: ''
    });
    setNotice(null);
  };

  const saveUser = async (event) => {
    event.preventDefault();
    setBusy(true);
    setNotice(null);

    const changes = {
      name: userForm.name,
      email: userForm.email,
      role: userForm.role
    };

    if (userForm.password) {
      changes.password = userForm.password;
    }

    try {
      await api.put(`/users/${userForm.id}`, changes, requestConfig);
      setUserForm(null);
      await loadUsers();
      setNotice({ type: 'success', text: 'User updated successfully.' });
    } catch (error) {
      setNotice({
        type: 'error',
        text: error.response?.data?.message ||
          'Could not update the user. Check that the backend is running.'
      });
    } finally {
      setBusy(false);
    }
  };

  const deleteUser = async (userId) => {
    setBusy(true);
    setNotice(null);

    try {
      await api.delete(`/users/${userId}`, requestConfig);
      await loadUsers();
      setNotice({ type: 'success', text: 'User deleted successfully.' });
    } catch (error) {
      setNotice({
        type: 'error',
        text: error.response?.data?.message ||
          'Could not delete the user. Check that the backend is running.'
      });
    } finally {
      setBusy(false);
    }
  };

  if (authLoading) {
    return <main className="page"><section className="section-card">Checking your profile…</section></main>;
  }

  if (!user || user.role !== 'admin') {
    return (
      <main className="page admin-page">
        <section className="section-card">
          <h1>Admin access required</h1>
          <p>Sign in with an administrator account to manage ATHLYX.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="page admin-page">
      <section className="hero-panel small-hero">
        <p className="eyebrow">ATHLYX ADMIN</p>
        <h1>Manage Sports and Users.</h1>
        <p>Admin tools are shown when the signed-in React user has the admin role.</p>
      </section>

      {notice && (
        <p className={`form-notice ${notice.type}`} role="status">{notice.text}</p>
      )}

      <section className="section-card">
        <h2>{editingSportId ? 'Update Sport' : 'Add Sport'}</h2>
        <form onSubmit={saveSport}>
          <label htmlFor="admin-sport-name">Name</label>
          <input
            id="admin-sport-name"
            name="name"
            value={sportForm.name}
            onChange={updateSportField}
            required
          />

          <label htmlFor="admin-sport-category">Category</label>
          <input
            id="admin-sport-category"
            name="category"
            value={sportForm.category}
            onChange={updateSportField}
          />

          <label htmlFor="admin-sport-description">Description</label>
          <textarea
            id="admin-sport-description"
            name="description"
            value={sportForm.description}
            onChange={updateSportField}
            rows="3"
            required
          />

          <label htmlFor="admin-sport-image">Sport Image</label>
          <input
            ref={imageInput}
            id="admin-sport-image"
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            onChange={(event) => setSportImage(event.target.files[0] || null)}
          />
          {imagePreview && (
            <p>
              <img
                src={imagePreview}
                alt="Sport image preview"
                width="180"
                height="120"
                style={{ objectFit: 'cover' }}
              />
            </p>
          )}

          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Saving…' : editingSportId ? 'Update Sport' : 'Add Sport'}
          </button>
          {editingSportId && (
            <button
              className="btn-secondary"
              type="button"
              onClick={() => {
                setEditingSportId(null);
                setSportForm(emptySport);
                setSportImage(null);
                setExistingImage(null);
                if (imageInput.current) {
                  imageInput.current.value = '';
                }
              }}
            >
              Cancel
            </button>
          )}
        </form>

        <div className="table-wrap">
          <table>
            <caption>Sports stored in ATHLYX</caption>
            <thead>
              <tr><th>Name</th><th>Category</th><th>Description</th><th>Image</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {sports.map((sport) => (
                <tr key={sport.id}>
                  <td>{sport.name}</td>
                  <td>{sport.category || '—'}</td>
                  <td>{sport.description || '—'}</td>
                  <td>
                    {sport.image ? (
                      <img
                        src={getSportImageUrl(sport.image)}
                        alt={sport.name}
                        width="72"
                        height="48"
                        style={{ objectFit: 'cover' }}
                      />
                    ) : '—'}
                  </td>
                  <td>
                    <button type="button" disabled={busy} onClick={() => editSport(sport)}>Edit</button>
                    <button type="button" disabled={busy} onClick={() => deleteSport(sport.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!sports.length && <p>No sports are in the database yet.</p>}
      </section>

      <section className="section-card">
        <h2>Manage Users</h2>
        {usersLoading ? (
          <p>Loading users…</p>
        ) : (
          <div className="table-wrap">
            <table>
              <caption>ATHLYX user accounts</caption>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {users.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.email}</td>
                    <td>{item.role}</td>
                    <td>
                      <button type="button" disabled={busy} onClick={() => editUser(item)}>Edit</button>
                      <button type="button" disabled={busy} onClick={() => deleteUser(item.id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {userForm && (
          <form onSubmit={saveUser}>
            <h3>Edit {userForm.name}</h3>
            <label htmlFor="admin-user-name">Name</label>
            <input
              id="admin-user-name"
              value={userForm.name}
              onChange={(event) => setUserForm((current) => ({ ...current, name: event.target.value }))}
              required
            />

            <label htmlFor="admin-user-email">Email</label>
            <input
              id="admin-user-email"
              type="email"
              value={userForm.email}
              onChange={(event) => setUserForm((current) => ({ ...current, email: event.target.value }))}
              required
            />

            <label htmlFor="admin-user-role">Role</label>
            <select
              id="admin-user-role"
              value={userForm.role}
              disabled={userForm.id === user.id}
              onChange={(event) => setUserForm((current) => ({ ...current, role: event.target.value }))}
            >
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
            {userForm.id === user.id && <p>Your own role cannot be changed here.</p>}

            <label htmlFor="admin-user-password">New Password (optional)</label>
            <input
              id="admin-user-password"
              type="password"
              minLength="8"
              value={userForm.password}
              onChange={(event) => setUserForm((current) => ({ ...current, password: event.target.value }))}
            />

            <button className="btn" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save User'}
            </button>
            <button className="btn-secondary" type="button" onClick={() => setUserForm(null)}>
              Cancel
            </button>
          </form>
        )}
      </section>
    </main>
  );
};

export default Admin;
