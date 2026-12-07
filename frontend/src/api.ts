
import axios from "axios";

const apiBaseUrl =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8001/api";

export const api = axios.create({ baseURL: apiBaseUrl });
export const publicApi = axios.create({ baseURL: apiBaseUrl });
const sessionApi = axios.create({ baseURL: apiBaseUrl });

type AuthTokens = { access: string; refresh: string };

function getStoredToken(key: string) {
  return sessionStorage.getItem(key) || localStorage.getItem(key);
}

export function hasAccessToken() {
  return Boolean(getStoredToken("sportix_access"));
}

export async function validateSession() {
  const access = getStoredToken("sportix_access");
  if (!access) return false;

  const refresh = getStoredToken("sportix_refresh");
  const headers = { Authorization: `Bearer ${access}` };

  try {
    await sessionApi.get("/auth/me/", { headers, timeout: 3500 });
    return true;
  } catch (error) {
    if (
      !axios.isAxiosError(error) ||
      error.response?.status !== 401 ||
      !refresh
    ) {
      throw error;
    }
  }

  const response = await sessionApi.post<{ access: string }>(
    "/auth/refresh/",
    { refresh },
    { timeout: 3500 }
  );

  if (!response.data.access) {
    throw new Error("The refresh endpoint returned no access token.");
  }

  const destination =
    localStorage.getItem("sportix_refresh") === refresh
      ? localStorage
      : sessionStorage;

  destination.setItem("sportix_access", response.data.access);

  await sessionApi.get("/auth/me/", {
    headers: { Authorization: `Bearer ${response.data.access}` },
    timeout: 3500,
  });

  return true;
}

export function saveAuthTokens(tokens: AuthTokens, rememberMe: boolean) {
  const destination = rememberMe ? localStorage : sessionStorage;
  const otherStorage = rememberMe ? sessionStorage : localStorage;

  otherStorage.removeItem("sportix_access");
  otherStorage.removeItem("sportix_refresh");

  destination.setItem("sportix_access", tokens.access);
  destination.setItem("sportix_refresh", tokens.refresh);
}

export function clearAuthTokens() {
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem("sportix_access");
    storage.removeItem("sportix_refresh");
  }
}

api.interceptors.request.use((config) => {
  const token = getStoredToken("sportix_access");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      clearAuthTokens();

      if (!window.location.pathname.includes("/login")) {
        window.location.assign("/login");
      }
    }

    return Promise.reject(error);
  }
);
