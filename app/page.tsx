import Link from 'next/link';
import { loadEntries, loadSolutions } from '@/lib/kb';
import SearchExperience from '@/components/SearchExperience';
import FileCard from '@/components/FileCard';
import { estAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [entries, solutions, admin] = await Promise.all([loadEntries(), loadSolutions(), estAdmin()]);

  const stats = [
    { label: 'Documents', value: entries.length, hint: 'Parcourir', href: '/browse' },
    { label: 'Dossiers', value: new Set(entries.map((e) => e.folder)).size, hint: 'Catégories', href: '/browse' },
    { label: 'Diagnostics', value: solutions.length, hint: 'Solutions actives', href: '/solutions' },
    {
      label: 'Fiches décrites',
      value: `${entries.filter((e) => e.description).length}/${entries.length}`,
      hint: 'À enrichir',
      href: '/browse?vue=sans-description',
    },
  ].filter((s) => admin || s.label !== 'Fiches décrites');

  const recents = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);

  return (
    <div className="space-y-12">
      <header className="space-y-4 pt-2">
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
          Base de <span className="text-muted">connaissance</span>
        </h1>
        <p className="text-lg text-slate-500">
          {!admin && !entries.length && !solutions.length
            ? 'Aucun document ni aucune solution ne vous a encore été attribué. Contactez votre administrateur.'
            : `${entries.length} document${entries.length > 1 ? 's' : ''} et ${solutions.length} solution${solutions.length > 1 ? 's' : ''}, à portée de main.`}
        </p>
      </header>

      <SearchExperience entries={entries} solutions={solutions} />

      <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${admin ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="card group p-5 transition hover:shadow-lift sm:p-6">
            <div className="eyebrow">{s.label}</div>
            <div className="mt-2 text-3xl font-bold sm:text-4xl">{s.value}</div>
            <div className="mt-1 text-xs text-slate-400 group-hover:text-brand-600">{s.hint} →</div>
          </Link>
        ))}
      </div>

      {recents.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Ajouts récents</h2>
            <Link href="/browse" className="text-sm font-medium text-brand-600 hover:underline">Tout voir</Link>
          </div>
          <div className="card p-2">
            {recents.map((e) => <FileCard key={e.id} entry={e} />)}
          </div>
        </section>
      )}
    </div>
  );
}
