import axios from "axios";

const TOKEN_KEYS = ["token", "authToken", "accessToken", "jwtToken", "auth_token", "access_token", "jwt"];

export const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

export function readAuthToken() {
  try {
    for (const key of TOKEN_KEYS) {
      for (const store of [window.localStorage, window.sessionStorage]) {
        const value = store.getItem(key);
        if (!value) continue;
        try {
          const parsed = JSON.parse(value);
          if (typeof parsed === "string") return parsed;
          if (parsed?.token) return parsed.token;
          if (parsed?.accessToken) return parsed.accessToken;
        } catch {
          return value;
        }
      }
    }

    const user = JSON.parse(window.localStorage.getItem("user") || window.sessionStorage.getItem("user") || "null");
    return user?.token || user?.accessToken || null;
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  for (const store of [window.localStorage, window.sessionStorage]) {
    TOKEN_KEYS.forEach((key) => store.removeItem(key));
    store.removeItem("user");
  }
}

const api = axios.create({ baseURL: API_BASE_URL });

api.interceptors.request.use((config) => {
  const token = readAuthToken();
  config.headers = config.headers || {};
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  } else {
    delete config.headers.Authorization;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthenticationRequest = error.config?.url?.startsWith("/auth/");
    if (error.response?.status === 401 && !isAuthenticationRequest) {
      clearAuthSession();
    }
    return Promise.reject(error);
  },
);

export default api;