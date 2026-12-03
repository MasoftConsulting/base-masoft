import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import PasswordForm from '@/components/PasswordForm';
import NomForm from './NomForm';

export const dynamic = 'force-dynamic';

export default async function ComptePage() {
  const s = await getSession();
  if (!s) redirect('/login');

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <PageHeader eyebrow="Mon compte" title={s.profil.nom || s.profil.email.split('@')[0]} subtitle={s.profil.email} />

      <section className="card space-y-4 p-6 sm:p-8">
        <div>
          <h2 className="text-lg font-bold">Profil</h2>
          <p className="text-sm text-slate-500">
            Rôle : <strong className="font-semibold text-ink">{s.profil.role === 'admin' ? 'Administrateur' : 'Membre'}</strong>
          </p>
        </div>
        <NomForm userId={s.profil.userId} nom={s.profil.nom} />
      </section>

      <section className="card space-y-4 p-6 sm:p-8">
        <div>
          <h2 className="text-lg font-bold">Mot de passe</h2>
          <p className="text-sm text-slate-500">Remplacez ici le mot de passe temporaire reçu de votre administrateur.</p>
        </div>
        <PasswordForm />
      </section>
    </div>
  );
}
