import { notFound } from 'next/navigation';
import { pageAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { loadEntries, loadSolutions } from '@/lib/kb';
import { enChoix } from '@/lib/acces';
import BackButton from '@/components/BackButton';
import { PageHeader } from '@/components/ui';
import AccesEditor from '@/components/AccesEditor';
import GroupeClient from './client';
import { emailActif } from '@/lib/email';

export const dynamic = 'force-dynamic';

export default async function GroupePage({ params }: { params: Promise<{ id: string }> }) {
  await pageAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = createAdminClient();
  const [{ data: groupe }, { data: membres }, { data: acces }, { data: profils }, entries, solutions] = await Promise.all([
    db.from('groupes').select('id, nom, description').eq('id', id).maybeSingle(),
    db.from('groupe_membres').select('user_id').eq('groupe_id', id),
    db.from('acces').select('dossier, document_id, solution_id').eq('groupe_id', id),
    db.from('profils').select('user_id, nom, email, role').order('nom'),
    loadEntries(),
    loadSolutions(),
  ]);
  if (!groupe) notFound();

  return (
    <div className="space-y-8">
      <BackButton />
      <PageHeader eyebrow="Administration · Groupe" title={groupe.nom} subtitle={groupe.description || undefined} />
      <GroupeClient
        emailActif={emailActif()}
        groupe={groupe}
        comptes={(profils ?? []).map((p) => ({ id: p.user_id, nom: p.nom || p.email.split('@')[0], email: p.email, admin: p.role === 'admin' }))}
        membres={(membres ?? []).map((m) => m.user_id)}
      />
      <div className="space-y-2">
        <h2 className="text-xl font-bold">Ce que les membres du groupe peuvent lire</h2>
      </div>
      <AccesEditor
        emailActif={emailActif()}
        endpoint={`/api/admin/groupes/${id}/acces`}
        sujet={{ texte: `Les membres du groupe ${groupe.nom}`, pluriel: true }}
        nomSucces={`du groupe ${groupe.nom}`}
        documents={entries.map((e) => ({ id: e.id, titre: e.title, dossier: e.folder, kind: e.kind }))}
        solutions={solutions.map((s) => ({ id: s.id, symptome: s.symptom, categorie: s.category, documentIds: s.documentIds }))}
        initial={enChoix(acces ?? [])}
      />
    </div>
  );
}
