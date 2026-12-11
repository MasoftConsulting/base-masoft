import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getEntry, loadEntries, loadMesFavoris, loadVersions, solutionsForDocument } from '@/lib/kb';
import FavoriBouton from '@/components/FavoriBouton';
import Preview from '@/components/Preview';
import EditDocument from '@/components/EditDocument';
import DocumentVersions from '@/components/DocumentVersions';
import BackButton from '@/components/BackButton';
import { ConfidentielBadge, KindBadge, formatDate } from '@/components/ui';
import { estAdmin, getSession } from '@/lib/auth';
import { noter } from '@/lib/journal';

export const dynamic = 'force-dynamic';

export default async function FilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = await getEntry(id);
  if (!entry) notFound();
  const [linked, all, historique, admin, favoris] = await Promise.all([solutionsForDocument(id), loadEntries(), loadVersions(id), estAdmin(), loadMesFavoris()]);
  const session = await getSession();
  if (session) await noter(session.user.id, 'consultation', { documentId: id, libelle: entry.title });
  const folders = [...new Set(all.map((e) => e.folder))].sort();

  // ?v= change à chaque nouvelle version : l'aperçu se recharge après un remplacement
  const fileUrl = `/api/file/${entry.id}?v=${entry.version}`;

  return (
    <div className="space-y-6">
      <BackButton />
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
            <KindBadge kind={entry.kind} />
            {entry.confidentiel && <ConfidentielBadge />}
            <Link href="/browse" className="hover:text-ink">{entry.folder}</Link>
            <span aria-hidden>·</span>
            <span>Ajouté le {formatDate(entry.createdAt)}</span>
            {entry.version > 1 && (
              <>
                <span aria-hidden>·</span>
                <span>Version {entry.version}, mise à jour le {formatDate(entry.fileUpdatedAt)}</span>
              </>
            )}
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{entry.title}</h1>
          <p className="truncate text-sm text-slate-400">{entry.filename}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <FavoriBouton documentId={entry.id} initial={favoris.documents.includes(entry.id)} />
          <a href={fileUrl} target="_blank" rel="noreferrer" className="btn-dark">Ouvrir</a>
          <a href={`${fileUrl}&download=1`} className="btn-ghost">Télécharger</a>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 lg:order-1">
          <Preview entry={entry} fileUrl={fileUrl} />
        </div>
        <aside className="space-y-4 lg:order-2">
          <EditDocument entry={entry} folders={folders} />
          <DocumentVersions
            entry={entry}
            versions={historique.versions}
            auteurs={historique.auteurs}
            currentBy={historique.fichierMajPar}
          />
          {linked.length > 0 && (
            <div className="card p-5">
              <div className="eyebrow mb-2">Utilisé dans</div>
              <ul className="space-y-1">
                {linked.map((s) => (
                  <li key={s.id}>
                    <Link href={admin ? `/solutions/${s.id}/modifier` : '/solutions'} className="block rounded-xl px-2 py-1.5 text-sm font-medium hover:bg-sand">
                      {s.symptom}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
