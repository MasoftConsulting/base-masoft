import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { PageHeader } from '@/components/ui';
import UtilisateursClient, { type Ligne } from './client';
import { emailActif } from '@/lib/email';
import { resumeAcces } from '@/lib/acces';

export const dynamic = 'force-dynamic';

export default async function UtilisateursPage() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (s.profil.role !== 'admin') redirect('/');

  const admin = createAdminClient();
  const [{ data: profils }, { data: auth }, { data: acces }, { data: appartenances }] = await Promise.all([
    admin.from('profils').select('user_id, email, nom, role, created_at').order('created_at'),
    admin.auth.admin.listUsers({ perPage: 1000 }),
    admin.from('acces').select('user_id, dossier, document_id, solution_id').not('user_id', 'is', null),
    admin.from('groupe_membres').select('user_id, groupes(nom)'),
  ]);
  const derniere = new Map(auth.users.map((u) => [u.id, u.last_sign_in_at ?? null]));

  const lignes: Ligne[] = (profils ?? []).map((p) => ({
    id: p.user_id,
    email: p.email,
    nom: p.nom,
    role: p.role,
    creeLe: p.created_at,
    derniereConnexion: derniere.get(p.user_id) ?? null,
    acces: resumeAcces((acces ?? []).filter((a) => a.user_id === p.user_id)),
    groupes: (appartenances ?? [])
      .filter((a) => a.user_id === p.user_id)
      .map((a) => (a.groupes as unknown as { nom: string } | null)?.nom ?? '')
      .filter(Boolean)
      .sort(),
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administration"
        title="Utilisateurs"
        subtitle="Créez les comptes de l’équipe. Un membre ne peut que lire ce que vous lui attribuez ; un administrateur voit et modifie tout."
      />
      <UtilisateursClient lignes={lignes} moi={s.profil.userId} emailActif={emailActif()} />
    </div>
  );
}

