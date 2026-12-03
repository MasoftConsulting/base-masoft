'use client';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import PasswordForm from '@/components/PasswordForm';

export default function NouveauMotDePassePage() {
  const router = useRouter();
  return (
    <AuthShell>
      <div className="space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">Nouveau mot de passe</h1>
          <p className="text-sm text-slate-500">Choisissez votre nouveau mot de passe.</p>
        </div>
        <PasswordForm
          submitLabel="Enregistrer et continuer"
          onDone={() => setTimeout(() => { router.replace('/'); router.refresh(); }, 800)}
        />
      </div>
    </AuthShell>
  );
}
