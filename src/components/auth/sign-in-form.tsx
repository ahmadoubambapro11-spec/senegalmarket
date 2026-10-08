'use client';

import { useState } from 'react';
import type { Route } from 'next';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { authClient } from '@/lib/auth-client';

// `next` vient de l'URL, donc non fiable : seul un chemin relatif interne est
// accepté, pour ne pas devenir une redirection ouverte vers un site externe.
function safeNext(value: string | null): Route {
  if (value && value.startsWith('/') && !value.startsWith('//')) return value as Route;
  return '/';
}

export function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    const { error: signInError } = await authClient.signIn.email({ email, password });

    setPending(false);
    if (signInError) {
      setError(signInError.message ?? 'Connexion impossible.');
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="mt-8 grid gap-4">
        <label className="grid gap-1 text-sm">
          <span className="text-muted">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-muted">Mot de passe</span>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>

        {error && <p className="text-sm text-accent">{error}</p>}

        <button
          type="submit"
          disabled={pending}
          className="mt-2 rounded-md bg-accent px-4 py-2 font-medium text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {pending ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>

      <p className="mt-6 text-sm text-muted">
        Pas de compte ?{' '}
        <Link href="/inscription" className="underline hover:text-accent">
          Créer un compte
        </Link>
      </p>
    </>
  );
}
