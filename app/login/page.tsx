'use client';
import { Suspense, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

/* Motif décoratif : bandes obliques reprenant les jambages du logo */
function BrandPattern() {
  return (
    <svg aria-hidden viewBox="0 0 800 800" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
      <g className="animate-drift" fill="white">
        <polygon points="420,-40 560,-40 900,700 760,700" opacity="0.06" />
        <polygon points="600,-40 700,-40 1040,700 940,700" opacity="0.05" />
        <polygon points="250,840 390,840 700,160 560,160" opacity="0.05" />
      </g>
      <g stroke="white" strokeOpacity="0.07" fill="none">
        <circle cx="120" cy="720" r="160" />
        <circle cx="120" cy="720" r="260" />
      </g>
    </svg>
  );
}

const FEATURES = [
  { t: 'Recherche dans le contenu', d: 'Le texte des PDF et des documents Word est indexé.' },
  { t: 'Diagnostics pas à pas', d: 'Symptôme, étapes de résolution et documents utiles.' },
  { t: 'Partagé avec l’équipe', d: 'Chaque solution documentée profite à tous.' },
];

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState(
    params.get('erreur') === 'lien' ? 'Ce lien a expiré ou a déjà été utilisé. Refaites une demande de mot de passe oublié.' : '',
  );
  const [loading, setLoading] = useState(false);

  // Erreurs renvoyées par Supabase dans le fragment d'URL (#error=…&error_code=otp_expired)
  useEffect(() => {
    if (!location.hash.includes('error')) return;
    const h = new URLSearchParams(location.hash.slice(1));
    const code = h.get('error_code');
    setError(
      code === 'otp_expired'
        ? 'Ce lien a expiré ou a déjà été utilisé. Refaites une demande de mot de passe oublié et ouvrez le lien une seule fois.'
        : h.get('error_description') ?? 'Le lien n’est pas valide.',
    );
    history.replaceState(null, '', location.pathname + location.search);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Renseignez votre email et votre mot de passe.');
      return;
    }
    setLoading(true);
    setError('');
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setError(
        error.message === 'Invalid login credentials'
          ? 'Email ou mot de passe incorrect.'
          : error.message === 'Email not confirmed'
            ? 'Ce compte n’a pas encore été confirmé.'
            : error.message,
      );
      setLoading(false);
      return;
    }
    router.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="w-full max-w-[380px] animate-fade-up space-y-7" noValidate>
      <div className="space-y-6">
        <Image src="/logo-masoft.png" alt="MASOFT Consulting — Data Insight" width={674} height={569} priority
          className="h-24 w-auto lg:hidden" />
        <div className="space-y-2">
          <h1 className="text-[28px] font-bold tracking-tight text-ink">Connexion</h1>
          <p className="text-slate-500">Connectez-vous pour accéder à la base de connaissance.</p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Adresse email</label>
          <div className="relative">
            <svg aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <rect x="3" y="5" width="18" height="14" rx="2.5" />
              <path strokeLinecap="round" d="m4 7 8 6 8-6" />
            </svg>
            <input id="email" type="email" autoComplete="email" autoFocus required value={email}
              onChange={(e) => setEmail(e.target.value)} placeholder="Votre adresse email"
              className="input bg-white pl-11" />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label className="label mb-0" htmlFor="password">Mot de passe</label>
            <Link href="/mot-de-passe-oublie" className="text-sm font-medium text-brand-600 hover:underline">Mot de passe oublié ?</Link>
          </div>
          <div className="relative">
            <svg aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
              <path strokeLinecap="round" d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
            </svg>
            <input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" required value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="••••••••"
              className="input bg-white pl-11 pr-24" />
            <button type="button" onClick={() => setShow((s) => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-sand hover:text-ink"
              aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
              {show ? 'Masquer' : 'Afficher'}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-inset ring-red-100">
          <svg aria-hidden className="mt-0.5 h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <circle cx="12" cy="12" r="9" /><path strokeLinecap="round" d="M12 8v5m0 3h.01" />
          </svg>
          {error}
        </div>
      )}

      <button type="submit" disabled={loading}
        className="btn w-full bg-brand-600 py-3.5 text-[15px] text-white shadow-[0_8px_24px_-8px_rgba(0,109,170,0.6)] hover:bg-brand-700">
        {loading && (
          <svg aria-hidden className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
            <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
        )}
        {loading ? 'Connexion…' : 'Se connecter'}
      </button>

      <p className="text-center text-sm text-slate-400">
        Pas encore de compte ?<br />Contactez votre administrateur MASOFT.
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="fixed inset-0 grid grid-cols-1 overflow-y-auto bg-sand lg:grid-cols-[1.05fr_1fr]">
      {/* Panneau de marque */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand-950 via-brand-800 to-brand-600 text-white lg:flex lg:flex-col lg:justify-between lg:p-14 xl:p-16">
        <BrandPattern />
        <div className="relative">
          <Image src="/logo-masoft-blanc.png" alt="MASOFT Consulting — Data Insight" width={559} height={472} priority className="h-28 w-auto" />
        </div>

        <div className="relative max-w-md space-y-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-100 ring-1 ring-inset ring-white/15">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-300" /> Base de connaissance
            </div>
            <h2 className="text-4xl font-bold leading-[1.1] tracking-tight xl:text-5xl">
              Trouver la solution<br />en <span className="text-brand-200">3 secondes</span>.
            </h2>
            <p className="text-lg leading-relaxed text-brand-100/80">
              Guides, procédures et diagnostics de l’équipe, réunis au même endroit.
            </p>
          </div>
          <ul className="space-y-4">
            {FEATURES.map((f) => (
              <li key={f.t} className="flex gap-3">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 ring-1 ring-inset ring-white/20">
                  <svg aria-hidden className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <span>
                  <span className="block font-semibold">{f.t}</span>
                  <span className="block text-sm text-brand-100/70">{f.d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div aria-hidden />
      </aside>

      {/* Formulaire */}
      <section className="flex min-h-full min-w-0 flex-col items-center justify-center px-6 py-12 sm:px-12">
        <Suspense>
          <LoginForm />
        </Suspense>
        <p className="mt-8 text-xs text-slate-400">© {new Date().getFullYear()} MASOFT Consulting · Data Insight</p>
      </section>
    </div>
  );
}
