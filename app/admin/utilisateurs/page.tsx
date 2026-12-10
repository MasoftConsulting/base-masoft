import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { PageHeader } from '@/components/ui';
import UtilisateursClient, { type Ligne } from './client';

export const dynamic = 'force-dynamic';

export default async function UtilisateursPage() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (s.profil.role !== 'admin') redirect('/');

  const admin = createAdminClient();
  const [{ data: profils }, { data: auth }, { data: acces }] = await Promise.all([
    admin.from('profils').select('user_id, email, nom, role, created_at').order('created_at'),
    admin.auth.admin.listUsers({ perPage: 1000 }),
    admin.from('acces').select('user_id, dossier, document_id, solution_id'),
  ]);
  const derniere = new Map(auth.users.map((u) => [u.id, u.last_sign_in_at ?? null]));

  const lignes: Ligne[] = (profils ?? []).map((p) => ({
    id: p.user_id,
    email: p.email,
    nom: p.nom,
    role: p.role,
    creeLe: p.created_at,
    derniereConnexion: derniere.get(p.user_id) ?? null,
    acces: resume((acces ?? []).filter((a) => a.user_id === p.user_id)),
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administration"
        title="Utilisateurs"
        subtitle="Créez les comptes de l’équipe. Un membre ne peut que lire ce que vous lui attribuez ; un administrateur voit et modifie tout."
      />
      <UtilisateursClient lignes={lignes} moi={s.profil.userId} />
    </div>
  );
}

type A = { dossier: string | null; document_id: string | null; solution_id: string | null };

/** « 2 dossiers · 3 documents · 1 solution » */
function resume(l: A[]) {
  const n = (k: number, mot: string) => (k ? `${k} ${mot}${k > 1 ? 's' : ''}` : '');
  return [
    n(l.filter((a) => a.dossier != null).length, 'dossier'),
    n(l.filter((a) => a.document_id).length, 'document'),
    n(l.filter((a) => a.solution_id).length, 'solution'),
  ].filter(Boolean).join(' · ');
}
