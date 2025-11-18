import axios from 'axios'

// Default to backend on port 5001 in development if env var is missing
const baseURL = process.env.REACT_APP_API_URL || 'http://localhost:5001/api'

export const api = axios.create({ baseURL })

// Attach Authorization header if token exists
api.interceptors.request.use((config) => {
  try {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers = {
          ...(config.headers || {}),
          Authorization: `Bearer ${token}`
        };
      }
    }
  } catch (_) {
    // no-op
  }
  return config;
});