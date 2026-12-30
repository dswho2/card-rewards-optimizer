import { useAuthStore } from '@/store/useAuthStore';

/** `mounted` is false on the server and until the saved session has been read. */
export function useAuthState() {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const userId = useAuthStore((s) => s.userId);
  const mounted = useAuthStore((s) => s.ready);
  return { isLoggedIn, userId, mounted };
}
