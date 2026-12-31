'use client';

import { useState } from 'react';
import { loginOrSignup } from '@/app/api/auth';
import { getErrorMessage } from '@/lib/errors';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import Modal from './ui/Modal';
import { Button } from './ui/button';
import { fieldClass } from './ui/field';

export default function SignInDialog() {
  const signIn = useAuthStore((s) => s.signIn);
  const sessionExpired = useAuthStore((s) => s.sessionExpired);
  const dismissSessionExpired = useAuthStore((s) => s.dismissSessionExpired);
  const closeSignIn = useUiStore((s) => s.closeSignIn);

  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const close = () => {
    dismissSessionExpired();
    closeSignIn();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const token = await loginOrSignup({ username, password, isLogin });
      if (!signIn(token)) throw new Error('We couldn’t sign you in. Please try again.');
      close();
    } catch (err) {
      setError(getErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <Modal title={isLogin ? 'Sign in' : 'Create your account'} onClose={close}>
      <p className="mb-5 text-muted">
        {sessionExpired
          ? 'Your session has expired. Please sign in again.'
          : 'Save your cards to get answers based on what you carry.'}
      </p>

      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Username
          <input
            data-autofocus
            className={fieldClass}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            required
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          {isLogin ? 'Password' : 'Password, 8 characters or more'}
          <input
            type="password"
            className={fieldClass}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            minLength={isLogin ? undefined : 8}
            required
          />
        </label>

        {error && <p role="alert" className="text-danger">{error}</p>}

        <Button type="submit" disabled={loading} className="mt-1 w-full">
          {isLogin ? 'Sign in' : 'Create account'}
        </Button>
      </form>

      <button
        type="button"
        className="mt-4 self-center p-2 text-muted underline underline-offset-4 hover:text-foreground"
        onClick={() => {
          setIsLogin(!isLogin);
          setError(null);
        }}
      >
        {isLogin ? 'New here? Create an account' : 'Already have an account? Sign in'}
      </button>
    </Modal>
  );
}
