'use client';
import { useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import { createClient } from '@/lib/supabase/client';

export default function MotDePasseOubliePage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [envoye, setEnvoye] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return setError('Renseignez votre adresse email.');
    setBusy(true);
    setError('');
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${location.origin}/auth/callback?next=/nouveau-mot-de-passe`,
    });
    setBusy(false);
    if (error) {
      setError(/rate limit/i.test(error.message)
        ? 'Trop de demandes. Réessayez dans quelques minutes.'
        : error.message);
      return;
    }
    setEnvoye(true);
  }

  return (
    <AuthShell>
      {envoye ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-xl text-emerald-600">✓</div>
          <h1 className="text-2xl font-bold tracking-tight">Vérifiez votre boîte mail</h1>
          <p className="text-sm leading-relaxed text-slate-500">
            Si un compte existe pour <strong className="text-ink">{email}</strong>, un lien de réinitialisation vient d’être envoyé.
            Ouvrez-le <strong>dans ce même navigateur</strong>.
          </p>
          <Link href="/login" className="btn-ghost w-full">Retour à la connexion</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-6" noValidate>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight">Mot de passe oublié</h1>
            <p className="text-sm text-slate-500">Saisissez votre email : vous recevrez un lien pour choisir un nouveau mot de passe.</p>
          </div>
          <div>
            <label className="label" htmlFor="email">Adresse email</label>
            <input id="email" type="email" autoComplete="email" autoFocus value={email}
              onChange={(e) => setEmail(e.target.value)} placeholder="Votre adresse email" className="input bg-white" />
          </div>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full py-3">
            {busy ? 'Envoi…' : 'Envoyer le lien'}
          </button>
          <Link href="/login" className="block text-center text-sm font-medium text-slate-500 hover:text-ink">← Retour à la connexion</Link>
        </form>
      )}
    </AuthShell>
  );
}
