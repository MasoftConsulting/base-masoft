import { notFound } from 'next/navigation';
import { pageAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { loadEntries, loadSolutions } from '@/lib/kb';
import BackButton from '@/components/BackButton';
import { PageHeader } from '@/components/ui';
import AccesClient from './client';

export const dynamic = 'force-dynamic';

export default async function AccesPage({ params }: { params: Promise<{ id: string }> }) {
  await pageAdmin();
  const { id } = await params;
  const admin = createAdminClient();
  const [{ data: profil }, { data: acces }, entries, solutions] = await Promise.all([
    admin.from('profils').select('email, nom, role').eq('user_id', id).maybeSingle(),
    admin.from('acces').select('dossier, document_id, solution_id').eq('user_id', id),
    loadEntries(),
    loadSolutions(),
  ]);
  if (!profil) notFound();
  const nom = profil.nom || profil.email;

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
      <AccesClient
        userId={id}
        nom={nom}
        documents={entries.map((e) => ({ id: e.id, titre: e.title, dossier: e.folder, kind: e.kind }))}
        solutions={solutions.map((s) => ({ id: s.id, symptome: s.symptom, categorie: s.category, documentIds: s.documentIds }))}
        initial={{
          dossiers: (acces ?? []).flatMap((a) => (a.dossier != null ? [a.dossier] : [])),
          documents: (acces ?? []).flatMap((a) => (a.document_id ? [a.document_id] : [])),
          solutions: (acces ?? []).flatMap((a) => (a.solution_id ? [a.solution_id] : [])),
        }}
      />
    </div>
  );
}
