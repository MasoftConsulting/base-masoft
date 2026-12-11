import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { PageHeader } from '@/components/ui';
import UtilisateursClient, { type Ligne } from './client';
import { emailActif } from '@/lib/email';

export const dynamic = 'force-dynamic';

export default async function UtilisateursPage() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (s.profil.role !== 'admin') redirect('/');

  const admin = createAdminClient();
  const [{ data: profils }, { data: auth }] = await Promise.all([
    admin.from('profils').select('user_id, email, nom, role, created_at').order('created_at'),
    admin.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const derniere = new Map(auth.users.map((u) => [u.id, u.last_sign_in_at ?? null]));

  const lignes: Ligne[] = (profils ?? []).map((p) => ({
    id: p.user_id,
    email: p.email,
    nom: p.nom,
    role: p.role,
    creeLe: p.created_at,
    derniereConnexion: derniere.get(p.user_id) ?? null,
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administration"
        title="Utilisateurs"
        subtitle="Créez les comptes de l’équipe. Un membre peut lire tous les documents et solutions, sauf les documents confidentiels ; un administrateur voit et modifie tout."
      />
      <UtilisateursClient lignes={lignes} moi={s.profil.userId} emailActif={emailActif()} />
    </div>
  );
}

