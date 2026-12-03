import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getEntry, loadEntries, solutionsForDocument } from '@/lib/kb';
import Preview from '@/components/Preview';
import EditDocument from '@/components/EditDocument';
import BackButton from '@/components/BackButton';
import { KindBadge, formatDate } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function FilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = await getEntry(id);
  if (!entry) notFound();
  const [linked, all] = await Promise.all([solutionsForDocument(id), loadEntries()]);
  const folders = [...new Set(all.map((e) => e.folder))].sort();

  const fileUrl = `/api/file/${entry.id}`;

  return (
    <div className="space-y-6">
      <BackButton />
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <KindBadge kind={entry.kind} />
            <Link href="/browse" className="hover:text-ink">{entry.folder}</Link>
            <span aria-hidden>·</span>
            <span>Ajouté le {formatDate(entry.createdAt)}</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{entry.title}</h1>
          <p className="truncate text-sm text-slate-400">{entry.filename}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <a href={fileUrl} target="_blank" rel="noreferrer" className="btn-dark">Ouvrir</a>
          <a href={`${fileUrl}?download=1`} className="btn-ghost">Télécharger</a>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 lg:order-1">
          <Preview entry={entry} fileUrl={fileUrl} />
        </div>
        <aside className="space-y-4 lg:order-2">
          <EditDocument entry={entry} folders={folders} />
          {linked.length > 0 && (
            <div className="card p-5">
              <div className="eyebrow mb-2">Utilisé dans</div>
              <ul className="space-y-1">
                {linked.map((s) => (
                  <li key={s.id}>
                    <Link href={`/solutions/${s.id}/modifier`} className="block rounded-xl px-2 py-1.5 text-sm font-medium hover:bg-sand">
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
