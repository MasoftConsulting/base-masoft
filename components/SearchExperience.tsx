'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { buildIndex, searchFiles, diagnose } from '@/lib/search';
import type { KbEntry, Solution } from '@/lib/types';
import FileCard from './FileCard';
import SolutionCard from './SolutionCard';
import { EmptyState } from './ui';
import { useEstAdmin } from './Role';
import { useNoterRechercheSansResultat } from '@/lib/recherches-client';

const SUGGESTIONS = ['scan to mail', 'certificat', 'connexion', 'format papier', 'consommables', 'OAuth'];

export default function SearchExperience({ entries, solutions }: { entries: KbEntry[]; solutions: Solution[] }) {
  const admin = useEstAdmin();
  const [q, setQ] = useState('');
  const ctx = useMemo(() => buildIndex(entries), [entries]);
  const fileResults = useMemo(() => (q.trim() ? searchFiles(q, ctx).slice(0, 30) : []), [q, ctx]);
  const solResults = useMemo(() => diagnose(q, solutions), [q, solutions]);
  const hasQuery = q.trim().length > 0;
  useNoterRechercheSansResultat(q, fileResults.length, solResults.length);

  return (
    <div className="space-y-6">
      <div className="card flex items-center gap-3 p-2 pl-5 focus-within:ring-4 focus-within:ring-brand-500/10">
        <svg aria-hidden className="h-5 w-5 shrink-0 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" d="m21 21-4.3-4.3M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z" />
        </svg>
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Décrivez le problème ou cherchez un document…"
          className="w-full bg-transparent py-3 text-lg outline-none placeholder:text-slate-300"
          aria-label="Rechercher"
        />
        {hasQuery && (
          <button onClick={() => setQ('')} className="rounded-full px-3 py-2 text-sm text-slate-400 hover:bg-sand hover:text-slate-700">
            Effacer
          </button>
        )}
      </div>

      {!hasQuery && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-400">Essayez :</span>
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => setQ(s)} className="chip-off py-1">{s}</button>
          ))}
        </div>
      )}

      {hasQuery && (
        <div className="grid gap-8 lg:grid-cols-5">
          <section className="space-y-3 lg:col-span-2">
            <h3 className="eyebrow">Solutions · {solResults.length}</h3>
            {solResults.length ? (
              solResults.slice(0, 3).map((r) => <SolutionCard key={r.solution.id} solution={r.solution} entries={entries} compact />)
            ) : (
              <EmptyState title="Aucune solution pour ce problème">
                {admin ? (
                  <><Link href="/new" className="font-medium text-brand-600 hover:underline">Documenter la solution</Link> une fois trouvée.</>
                ) : (
                  'Essayez d’autres mots.'
                )}
              </EmptyState>
            )}
            {solResults.length > 3 && (
              <Link href="/solutions" className="block text-center text-sm font-medium text-brand-600 hover:underline">
                Voir tous les diagnostics
              </Link>
            )}
          </section>

          <section className="space-y-3 lg:col-span-3">
            <h3 className="eyebrow">Documents · {fileResults.length}</h3>
            {fileResults.length ? (
              <div className="card p-2">
                {fileResults.map((r) => (
                  <FileCard key={r.entry.id} entry={r.entry} matchedTags={r.matchedTags} snippet={r.snippet} />
                ))}
              </div>
            ) : (
              <EmptyState title="Aucun document trouvé">Essayez un autre mot-clé.</EmptyState>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
