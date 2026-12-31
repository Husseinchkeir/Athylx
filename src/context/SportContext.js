import { createContext, useEffect, useState } from 'react';
import api from '../api.js';

const SportContext = createContext(null);

const errorMessage = (error, fallback) => {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }

  if (error?.request) {
    return fallback;
  }

  return error?.message || fallback;
};

export const SportProvider = ({ children }) => {
  const [favorite, setFavoriteState] = useState(() => {
    try {
      const saved = localStorage.getItem('sportsHubFavorite');
      return ['Football', 'Basketball', 'Tennis'].includes(saved)
        ? saved
        : 'Football';
    } catch {
      return 'Football';
    }
  });
  const [sports, setSports] = useState([]);
  const [sportsLoading, setSportsLoading] = useState(true);
  const [sportsError, setSportsError] = useState('');
  const [favoriteSports, setFavoriteSports] = useState([]);
  const [savedMatches, setSavedMatches] = useState([]);
  const [privateDataError, setPrivateDataError] = useState('');

  const setFavorite = (sport) => {
    setFavoriteState(sport);

    try {
      localStorage.setItem('sportsHubFavorite', sport);
    } catch {
      // Keep the display preference in memory if browser storage is unavailable.
    }
  };

  const refreshSports = async () => {
    setSportsLoading(true);

    try {
      const response = await api.get('/sports');
      setSports(Array.isArray(response.data) ? response.data : []);
      setSportsError('');
      return response.data;
    } catch (error) {
      setSportsError(errorMessage(error, 'Could not load sports.'));
      throw error;
    } finally {
      setSportsLoading(false);
    }
  };

  const refreshFavorites = async (user) => {
    if (!user) {
      setFavoriteSports([]);
      return [];
    }

    const response = await api.get('/favorites', {
      headers: {
        'X-User-Id': user.id,
        'X-User-Role': user.role
      }
    });
    const data = Array.isArray(response.data) ? response.data : [];
    setFavoriteSports(data);
    return data;
  };

  const refreshSavedMatches = async (user) => {
    if (!user) {
      setSavedMatches([]);
      return [];
    }

    const response = await api.get('/saved-matches', {
      headers: {
        'X-User-Id': user.id,
        'X-User-Role': user.role
      }
    });
    const data = Array.isArray(response.data) ? response.data : [];
    setSavedMatches(data);
    return data;
  };

  const refreshPrivateData = async (user) => {
    try {
      await Promise.all([
        refreshFavorites(user),
        refreshSavedMatches(user)
      ]);
      setPrivateDataError('');
    } catch (error) {
      setPrivateDataError(errorMessage(error, 'Could not load your saved data.'));
    }
  };

  const clearPrivateData = () => {
    setFavoriteSports([]);
    setSavedMatches([]);
    setPrivateDataError('');
  };

  const addFavoriteSport = async (user, sportId) => {
    await api.post('/favorites', { sport_id: sportId }, {
      headers: {
        'X-User-Id': user.id,
        'X-User-Role': user.role
      }
    });
    return refreshFavorites(user);
  };

  const removeFavoriteSport = async (user, favoriteId) => {
    await api.delete(`/favorites/${favoriteId}`, {
      headers: {
        'X-User-Id': user.id,
        'X-User-Role': user.role
      }
    });
    return refreshFavorites(user);
  };

  const saveMatch = async (user, match) => {
    await api.post('/saved-matches', match, {
      headers: {
        'X-User-Id': user.id,
        'X-User-Role': user.role
      }
    });
    return refreshSavedMatches(user);
  };

  const removeSavedMatch = async (user, savedMatchId) => {
    await api.delete(`/saved-matches/${savedMatchId}`, {
      headers: {
        'X-User-Id': user.id,
        'X-User-Role': user.role
      }
    });
    return refreshSavedMatches(user);
  };

  useEffect(() => {
    refreshSports().catch(() => {});
  }, []);

  return (
    <SportContext.Provider
      value={{
        favorite,
        setFavorite,
        sports,
        sportsLoading,
        sportsError,
        refreshSports,
        favoriteSports,
        refreshFavorites,
        addFavoriteSport,
        removeFavoriteSport,
        savedMatches,
        refreshSavedMatches,
        refreshPrivateData,
        clearPrivateData,
        saveMatch,
        removeSavedMatch,
        privateDataError
      }}
    >
      {children}
    </SportContext.Provider>
  );
};

export default SportContext;
