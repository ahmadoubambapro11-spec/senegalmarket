import { Suspense } from 'react';
import { SignInForm } from '@/components/auth/sign-in-form';

export default function SignInPage() {
  return (
    <main className="mx-auto max-w-sm px-6 py-16">
      <h1 className="font-display text-2xl font-extrabold">Connexion</h1>
      <Suspense>
        <SignInForm />
      </Suspense>
    </main>
  );
}
