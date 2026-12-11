import Link from 'next/link';
import { pageAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { resumeAcces } from '@/lib/acces';
import { EmptyState, PageHeader } from '@/components/ui';
import NouveauGroupe from './NouveauGroupe';

export const dynamic = 'force-dynamic';

export default async function GroupesPage() {
  await pageAdmin();
  const db = createAdminClient();
  const [{ data: groupes }, { data: membres }, { data: acces }, { data: profils }] = await Promise.all([
    db.from('groupes').select('id, nom, description').order('nom'),
    db.from('groupe_membres').select('groupe_id, user_id'),
    db.from('acces').select('groupe_id, dossier, document_id, solution_id').not('groupe_id', 'is', null),
    db.from('profils').select('user_id, nom, email'),
  ]);
  const nom = new Map((profils ?? []).map((p) => [p.user_id, p.nom || p.email.split('@')[0]]));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administration"
        title="Groupes d’accès"
        subtitle="Attribuez des dossiers, documents et solutions à un groupe (ex. « Techniciens ») : tous ses membres pourront les lire, en plus de leurs accès personnels."
      />
      <NouveauGroupe />
      {!groupes?.length ? (
        <EmptyState title="Aucun groupe">Créez un premier groupe ci-dessus, puis ajoutez-y des membres et des accès.</EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {groupes.map((g) => {
            const ms = (membres ?? []).filter((m) => m.groupe_id === g.id).map((m) => nom.get(m.user_id) ?? '—');
            const resume = resumeAcces((acces ?? []).filter((a) => a.groupe_id === g.id));
            return (
              <Link key={g.id} href={`/admin/groupes/${g.id}`} className="card group space-y-2 p-5 transition hover:shadow-lift">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-bold text-ink">{g.nom}</h2>
                  <span className="text-sm text-slate-400 group-hover:text-brand-600">Gérer →</span>
                </div>
                {g.description && <p className="text-sm text-slate-500">{g.description}</p>}
                <p className="text-sm text-slate-600">
                  <strong className="text-ink">{ms.length}</strong> membre{ms.length > 1 ? 's' : ''}
                  {ms.length > 0 && <span className="text-slate-500"> : {ms.slice(0, 4).join(', ')}{ms.length > 4 ? '…' : ''}</span>}
                </p>
                <p className={`text-xs font-medium ${resume ? 'text-brand-700' : 'text-amber-600'}`}>
                  {resume ? `Lit : ${resume}` : 'Aucun accès attribué'}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
