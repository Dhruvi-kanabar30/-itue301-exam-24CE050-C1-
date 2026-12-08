import axios from 'axios';

/**
 * Pre-configured Axios instance pointing to the SwiftParcel REST API.
 * Uses VITE_API_URL from .env or defaults to http://localhost:5000/api/v1.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;
