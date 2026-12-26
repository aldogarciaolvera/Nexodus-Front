import { useAuthStore } from '../store/authStore';
import { ApiError, normalizeErrorMessage, handleResponse } from './apiErrors';

export { ApiError, normalizeErrorMessage, handleResponse };

let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

export const apiFetch = async (endpoint: string, options: RequestInit & { timeout?: number } = {}) => {
  const { accessToken } = useAuthStore.getState();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (accessToken && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const API_URL = useAuthStore.getState().getApiUrl();

  const controller = new AbortController();
  const isAiEndpoint =
    endpoint.includes('/ai/') ||
    endpoint.includes('/vision') ||
    endpoint.includes('/lens/');
  const defaultTimeout = isAiEndpoint ? 60000 : 30000;
  const requestTimeout = options.timeout ?? defaultTimeout;
  const timeoutId = setTimeout(() => controller.abort(), requestTimeout);

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/refresh')) {
      const { refreshToken, updateAccessToken, updateTokens, logout } = useAuthStore.getState();
      if (refreshToken) {
        if (!isRefreshing) {
          isRefreshing = true;
          refreshPromise = new Promise(async (resolve) => {
            const refreshController = new AbortController();
            const refreshTimeoutId = setTimeout(() => refreshController.abort(), 15000);
            try {
              const currentAccessToken = useAuthStore.getState().accessToken;
              const refreshResponse = await fetch(`${API_URL}/api/auth/refresh`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: currentAccessToken, refreshToken }),
                signal: refreshController.signal,
              });

              if (refreshResponse.ok) {
                const data = await refreshResponse.json();
                const newToken = data.content?.token || data.token || data.content?.accessToken || data.accessToken;
                const newRefreshToken = data.content?.refreshToken || data.refreshToken;

                if (newToken && newRefreshToken) {
                  await updateTokens(newToken, newRefreshToken);
                } else if (newToken) {
                  await updateAccessToken(newToken);
                }
                resolve(true);
              } else {
                await logout();
                resolve(false);
              }
            } catch {
              await logout();
              resolve(false);
            } finally {
              clearTimeout(refreshTimeoutId);
              isRefreshing = false;
              refreshPromise = null;
            }
          });
        }

        const refreshSuccess = await refreshPromise;

        if (refreshSuccess) {
          const freshAccessToken = useAuthStore.getState().accessToken;
          headers.Authorization = `Bearer ${freshAccessToken}`;
          const retryController = new AbortController();
          const retryTimeoutId = setTimeout(() => retryController.abort(), requestTimeout);
          try {
            return await fetch(`${API_URL}${endpoint}`, {
              ...options,
              headers,
              signal: retryController.signal,
            });
          } finally {
            clearTimeout(retryTimeoutId);
          }
        }
      } else {
        await logout();
      }
    }

    return response;
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    throw new Error(normalizeErrorMessage(err));
  }
};
