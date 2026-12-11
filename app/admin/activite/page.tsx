import { pageAdmin } from '@/lib/auth';
import { LIBELLES_ACTIONS, type ActionJournal } from '@/lib/journal';
import { PageHeader } from '@/components/ui';
import ActiviteClient, { type Evenement } from './client';

export const dynamic = 'force-dynamic';

const LIMITE = 500;

export default async function ActivitePage() {
  const { supabase } = await pageAdmin();
  const [{ data: lignes }, { data: profils }] = await Promise.all([
    supabase
      .from('journal')
      .select('id, cree_le, user_id, action, document_id, solution_id, libelle')
      .order('cree_le', { ascending: false })
      .limit(LIMITE),
    supabase.from('profils').select('user_id, nom, email, role'),
  ]);
  const personnes = new Map((profils ?? []).map((p) => [p.user_id, { nom: p.nom || p.email.split('@')[0], role: p.role as string }]));

  const evenements: Evenement[] = (lignes ?? []).map((l) => ({
    id: l.id,
    date: l.cree_le,
    userId: l.user_id ?? '',
    qui: l.user_id ? personnes.get(l.user_id)?.nom ?? 'Compte supprimé' : 'Compte supprimé',
    membre: l.user_id ? personnes.get(l.user_id)?.role === 'membre' : false,
    action: l.action,
    verbe: LIBELLES_ACTIONS[l.action as ActionJournal] ?? l.action,
    libelle: l.libelle,
    lien: l.document_id ? `/f/${l.document_id}` : l.solution_id ? '/solutions' : null,
    type: l.document_id ? 'document' : l.solution_id ? 'solution' : '',
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administration"
        title="Activité"
        subtitle={`Qui a consulté, téléchargé, ajouté, modifié ou supprimé quoi. Les ${LIMITE} dernières actions.`}
      />
      <ActiviteClient evenements={evenements} />
    </div>
  );
}
