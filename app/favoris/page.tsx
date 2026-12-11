import { loadEntries, loadMesFavoris, loadSolutions } from '@/lib/kb';
import FileCard from '@/components/FileCard';
import FavorisSolutions from './FavorisSolutions';
import { EmptyState, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function FavorisPage() {
  const [entries, solutions, favoris] = await Promise.all([loadEntries(), loadSolutions(), loadMesFavoris()]);
  const parId = new Map(entries.map((e) => [e.id, e]));
  const docs = favoris.documents.map((id) => parId.get(id)).filter((e): e is NonNullable<typeof e> => !!e);
  const ordre = new Map(favoris.solutions.map((id, i) => [id, i]));
  const sols = solutions.filter((s) => s.favori).sort((a, b) => (ordre.get(a.id) ?? 0) - (ordre.get(b.id) ?? 0));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Favoris"
        title="Vos favoris"
        subtitle="Les documents et solutions que vous avez marqués d’une étoile, pour les retrouver en un clic."
      />
      {!docs.length && !sols.length ? (
        <EmptyState title="Aucun favori pour l’instant">
          Cliquez sur l’étoile « Favori » d’un document ou d’une solution pour l’ajouter ici.
        </EmptyState>
      ) : (
        <div className="grid gap-8 lg:grid-cols-5">
          <section className="space-y-3 lg:col-span-3">
            <h2 className="eyebrow">Documents · {docs.length}</h2>
            {docs.length ? (
              <div className="card p-2">{docs.map((e) => <FileCard key={e.id} entry={e} />)}</div>
            ) : (
              <p className="text-sm text-slate-400">Aucun document en favori.</p>
            )}
          </section>
          <section className="space-y-3 lg:col-span-2">
            <h2 className="eyebrow">Solutions · {sols.length}</h2>
            {sols.length ? <FavorisSolutions solutions={sols} entries={entries} /> : <p className="text-sm text-slate-400">Aucune solution en favori.</p>}
          </section>
        </div>
      )}
    </div>
  );
}
