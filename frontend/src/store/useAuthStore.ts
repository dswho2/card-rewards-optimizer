import { create } from 'zustand';

const TOKEN_KEY = 'auth_token';

interface Session {
  token: string | null;
  userId: string | null;
  isLoggedIn: boolean;
}

interface AuthState extends Session {
  /** False until the saved session has been read from the browser. */
  ready: boolean;
  /** True after the server or the clock ended the session, until the next sign in. */
  sessionExpired: boolean;
  initializeAuth: () => void;
  /** Returns false if the token can't be used. */
  signIn: (token: string) => boolean;
  /** Ignored if the user has signed in again since `token` was sent. */
  expireSession: (token: string) => void;
  dismissSessionExpired: () => void;
  logout: () => void;
}

interface TokenPayload {
  id?: string | number;
  exp?: number;
}

const signedOut: Session = { token: null, userId: null, isLoggedIn: false };

function decodeToken(token: string): TokenPayload | null {
  try {
    // JWTs use the URL-safe base64 alphabet, which atob does not accept
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)) as TokenPayload;
  } catch {
    return null;
  }
}

function readSession(token: string): Session | null {
  const payload = decodeToken(token);
  if (payload?.id === undefined) return null;
  if (payload.exp && payload.exp * 1000 <= Date.now()) return null;
  return { token, userId: String(payload.id), isLoggedIn: true };
}

export const useAuthStore = create<AuthState>((set, get) => ({
  ...signedOut,
  ready: false,
  sessionExpired: false,

  initializeAuth: () => {
    const token = localStorage.getItem(TOKEN_KEY);
    const session = token ? readSession(token) : null;
    if (token && !session) localStorage.removeItem(TOKEN_KEY);
    set({ ...(session ?? signedOut), ready: true, sessionExpired: Boolean(token && !session) });
  },

  signIn: (token) => {
    const session = readSession(token);
    if (!session) return false;
    localStorage.setItem(TOKEN_KEY, token);
    set({ ...session, ready: true, sessionExpired: false });
    return true;
  },

  expireSession: (token) => {
    if (get().token !== token) return;
    localStorage.removeItem(TOKEN_KEY);
    set({ ...signedOut, sessionExpired: true });
  },

  dismissSessionExpired: () => set({ sessionExpired: false }),

  logout: () => {
    localStorage.removeItem(TOKEN_KEY);
    set({ ...signedOut, sessionExpired: false });
  },
}));
