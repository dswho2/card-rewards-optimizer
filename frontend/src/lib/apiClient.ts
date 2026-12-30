import { APIError } from '@/lib/errors';
import { useAuthStore } from '@/store/useAuthStore';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Shown when the server gives no message of its own. */
  fallbackMessage: string;
}

interface ErrorBody {
  message?: string;
  error?: string;
}

/**
 * Calls the API with the saved session, if there is one. Every failure is an
 * APIError whose message can be shown to the user (status 0 = no connection).
 */
export async function apiRequest<T>(
  path: string,
  { method = 'GET', body, fallbackMessage }: RequestOptions
): Promise<T> {
  const token = useAuthStore.getState().token;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new APIError('Can’t reach the server. Check your connection and try again.', 0);
  }

  const data: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && token) useAuthStore.getState().expireSession(token);

    const { message, error } = (data ?? {}) as ErrorBody;
    // A 5xx message describes the server's problem, not something the user can act on
    const serverMessage = res.status < 500 ? message || error : undefined;
    throw new APIError(serverMessage || fallbackMessage, res.status, data);
  }

  if (data === null) throw new APIError(fallbackMessage, res.status);
  return data as T;
}
