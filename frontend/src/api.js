import axios from "axios";
import { useAuth } from "./store/auth";

const rawApiUrl = (import.meta.env.VITE_API_URL || "http://localhost:5001")
  .trim()
  .replace(/\/+$/, "");

export const API_BASE_URL = /^https?:\/\//i.test(rawApiUrl)
  ? rawApiUrl
  : rawApiUrl.includes(".")
  ? `https://${rawApiUrl}`
  : `https://${rawApiUrl}.onrender.com`;

export function getAuthToken() {
  return useAuth.getState().token || localStorage.getItem("token") || null;
}

export function getAuthHeaders(extra = {}) {
  const token = getAuthToken();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// Shared Axios instance with automatic JWT injection and 401 handling
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuth.getState().logout();
    }
    return Promise.reject(error);
  }
);

// Shared Fetch helper for JSON and SSE streaming endpoints
export async function authFetch(path, options = {}) {
  const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
  const headers = getAuthHeaders(options.headers || {});
  const response = await fetch(url, { ...options, headers });

  if (response.status === 401) {
    useAuth.getState().logout();
  }

  return response;
}
