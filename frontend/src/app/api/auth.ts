import { apiRequest } from '@/lib/apiClient';

interface Credentials {
  username: string;
  password: string;
}

/** Signs in, or creates the account, and returns the session token. */
export async function loginOrSignup({
  username,
  password,
  isLogin,
}: Credentials & { isLogin: boolean }): Promise<string> {
  const { token } = await apiRequest<{ token: string }>(isLogin ? '/api/login' : '/api/signup', {
    method: 'POST',
    body: { username, password },
    fallbackMessage: isLogin
      ? 'We couldn’t sign you in. Please try again.'
      : 'We couldn’t create your account. Please try again.',
  });
  return token;
}
