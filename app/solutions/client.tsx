'use client';
import { useMemo, useState } from 'react';
import SolutionCard from '@/components/SolutionCard';
import { EmptyState } from '@/components/ui';
import { diagnose } from '@/lib/search';
import type { Solution, KbEntry } from '@/lib/types';
import { useNoterRechercheSansResultat } from '@/lib/recherches-client';

export default function SolutionsClient({ solutions, entries }: { solutions: Solution[]; entries: KbEntry[] }) {
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');

  const counts = useMemo(
    () => solutions.reduce<Record<string, number>>((a, s) => ((a[s.category] = (a[s.category] ?? 0) + 1), a), {}),
    [solutions],
  );

  const filtered = useMemo(() => {
    const base = q.trim() ? diagnose(q, solutions).map((r) => r.solution) : solutions;
    return base.filter((s) => !cat || s.category === cat);
  }, [q, cat, solutions]);
  // Seulement sans filtre de catégorie : sinon « aucun résultat » peut venir du filtre
  useNoterRechercheSansResultat(cat ? '' : q, null, filtered.length);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Décrire le symptôme…" className="input bg-white lg:max-w-sm" />
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setCat('')} className={!cat ? 'chip-on' : 'chip-off'}>
            Toutes <span className="opacity-60">{solutions.length}</span>
          </button>
          {Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)).map(([c, n]) => (
            <button key={c} onClick={() => setCat(c)} className={cat === c ? 'chip-on' : 'chip-off'}>
              {c} <span className="opacity-60">{n}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((s) => <SolutionCard key={s.id} solution={s} entries={entries} />)}
        </div>
      ) : (
        <EmptyState title="Aucun diagnostic">Aucune solution ne correspond à ces critères.</EmptyState>
      )}
    </div>
  );
}
