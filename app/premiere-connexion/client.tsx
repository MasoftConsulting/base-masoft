'use client';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import PasswordForm from '@/components/PasswordForm';
import { createClient } from '@/lib/supabase/client';

export default function PremiereConnexion({ prenom, email }: { prenom: string; email: string }) {
  const router = useRouter();

  async function deconnexion() {
    await createClient().auth.signOut();
    router.replace('/login');
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-md space-y-6 pt-16">
      <div className="flex items-center gap-3">
        <Image src="/logo-masoft.png" alt="MASOFT" width={44} height={44} className="h-11 w-auto" />
        <div className="text-sm font-semibold uppercase tracking-wide text-slate-500">Base de connaissance</div>
      </div>
      <section className="card space-y-5 p-6 sm:p-8">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">Bienvenue{prenom ? `, ${prenom}` : ''} !</h1>
          <p className="text-sm text-slate-500">
            Pour sécuriser votre compte <strong className="font-medium text-ink">{email}</strong>, choisissez votre propre
            mot de passe. Celui que vous avez reçu ne fonctionnera plus ensuite.
          </p>
        </div>
        <PasswordForm
          submitLabel="Enregistrer et continuer"
          onDone={() => {
            router.replace('/');
            router.refresh();
          }}
        />
      </section>
      <button onClick={deconnexion} className="mx-auto block text-sm text-slate-500 hover:text-ink">
        Se déconnecter
      </button>
    </div>
  );
}
