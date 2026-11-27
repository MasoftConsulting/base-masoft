import { notFound } from 'next/navigation';
import { getEntry } from '@/lib/kb';
import Preview from '@/components/Preview';
import EditDocument from '@/components/EditDocument';

export const dynamic = 'force-dynamic';

export default async function FilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = getEntry(id);
  if (!entry) notFound();

  const fileUrl = `/api/file/${entry.relativePath.split('/').map(encodeURIComponent).join('/')}`;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{entry.title}</h1>
        <p className="text-sm text-slate-500">{entry.folder} · {entry.ext.toUpperCase()}</p>
        <div className="flex gap-2 pt-2">
          <a href={fileUrl} target="_blank" rel="noreferrer" className="rounded-full bg-[#1A1A1A] px-5 py-2 text-sm font-medium text-white">Ouvrir</a>
          <a href={`${fileUrl}?download=1`} className="rounded-full border border-slate-200 bg-white px-5 py-2 text-sm font-medium">Télécharger</a>
        </div>
      </header>

      {/* Le bloc d'édition */}
      <EditDocument entry={entry} />

      <Preview entry={entry} fileUrl={fileUrl} />
    </div>
  );
}