import Link from 'next/link';
import { notFound } from 'next/navigation';
import { pageAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { loadEntries, loadSolutions } from '@/lib/kb';
import { enChoix } from '@/lib/acces';
import BackButton from '@/components/BackButton';
import { PageHeader } from '@/components/ui';
import AccesEditor, { type Herites } from '@/components/AccesEditor';
import { emailActif } from '@/lib/email';

export const dynamic = 'force-dynamic';

export default async function AccesPage({ params }: { params: Promise<{ id: string }> }) {
  await pageAdmin();
  const { id } = await params;
  const admin = createAdminClient();
  const [{ data: profil }, { data: acces }, { data: appartenances }, entries, solutions] = await Promise.all([
    admin.from('profils').select('email, nom, role').eq('user_id', id).maybeSingle(),
    admin.from('acces').select('dossier, document_id, solution_id').eq('user_id', id),
    admin.from('groupe_membres').select('groupe_id, groupes(id, nom)').eq('user_id', id),
    loadEntries(),
    loadSolutions(),
  ]);
  if (!profil) notFound();
  const nom = profil.nom || profil.email;

  // Ce que le membre reçoit de ses groupes
  const groupes = (appartenances ?? [])
    .map((a) => a.groupes as unknown as { id: string; nom: string } | null)
    .filter((g): g is { id: string; nom: string } => !!g)
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const herites: Herites = { dossiers: {}, documents: {}, solutions: {} };
  if (groupes.length) {
    const { data: accesGroupes } = await admin
      .from('acces')
      .select('groupe_id, dossier, document_id, solution_id')
      .in('groupe_id', groupes.map((g) => g.id));
    const nomGroupe = new Map(groupes.map((g) => [g.id, g.nom]));
    const ajoute = (m: Record<string, string[]>, k: string, g: string) => { (m[k] ??= []).includes(g) || m[k].push(g); };
    for (const a of accesGroupes ?? []) {
      const g = nomGroupe.get(a.groupe_id) ?? '';
      if (a.dossier != null) ajoute(herites.dossiers, a.dossier, g);
      if (a.document_id) ajoute(herites.documents, a.document_id, g);
      if (a.solution_id) ajoute(herites.solutions, a.solution_id, g);
    }
  }

  return (
    <div className="space-y-8">
      <BackButton />
      <PageHeader
        eyebrow="Administration · Accès"
        title={nom}
        subtitle={
          profil.role === 'admin'
            ? 'Administrateur : il voit et modifie déjà tout. Ces attributions ne serviront que s’il redevient membre.'
            : 'Cochez ce que ce membre peut consulter. Il ne pourra rien ajouter, modifier ni supprimer.'
        }
      />
      <div className="card flex flex-wrap items-center gap-2 p-4 text-sm">
        <span className="font-semibold text-ink">Groupes :</span>
        {groupes.length ? (
          groupes.map((g) => (
            <Link key={g.id} href={`/admin/groupes/${g.id}`} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 hover:bg-brand-100">
              {g.nom}
            </Link>
          ))
        ) : (
          <span className="text-slate-500">aucun.</span>
        )}
        <span className="text-slate-500">
          {groupes.length ? 'Ce que ces groupes donnent apparaît coché et grisé ci-dessous. ' : ''}
          <Link href="/admin/groupes" className="font-medium text-brand-600 hover:underline">Gérer les groupes →</Link>
        </span>
      </div>
      <AccesEditor
        emailActif={emailActif()}
        endpoint={`/api/admin/utilisateurs/${id}/acces`}
        sujet={{ texte: nom, pluriel: false }}
        nomSucces={`de ${nom}`}
        documents={entries.map((e) => ({ id: e.id, titre: e.title, dossier: e.folder, kind: e.kind }))}
        solutions={solutions.map((s) => ({ id: s.id, symptome: s.symptom, categorie: s.category, documentIds: s.documentIds }))}
        initial={enChoix(acces ?? [])}
        herites={herites}
      />
    </div>
  );
}
