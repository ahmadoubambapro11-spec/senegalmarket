'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { authClient } from '@/lib/auth-client';

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    // `role` n'est pas envoyé : le champ est `input: false` côté serveur
    // (voir src/lib/auth.ts), tout compte créé ici est un acheteur.
    const { error: signUpError } = await authClient.signUp.email({ name, email, password });

    setPending(false);
    if (signUpError) {
      setError(signUpError.message ?? 'Inscription impossible.');
      return;
    }
    router.push('/');
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-sm px-6 py-16">
      <h1 className="font-display text-2xl font-extrabold">Créer un compte</h1>

      <form onSubmit={handleSubmit} className="mt-8 grid gap-4">
        <label className="grid gap-1 text-sm">
          <span className="text-muted">Nom</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-md border border-border bg-surface px-3 py-2"
          />
        </label>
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
            minLength={10}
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
          {pending ? 'Création…' : 'Créer mon compte'}
        </button>
      </form>

      <p className="mt-6 text-sm text-muted">
        Déjà un compte ?{' '}
        <Link href="/connexion" className="underline hover:text-accent">
          Se connecter
        </Link>
      </p>
    </main>
  );
}
