'use client';
import SolutionCard from '@/components/SolutionCard';
import type { KbEntry, Solution } from '@/lib/types';

export default function FavorisSolutions({ solutions, entries }: { solutions: Solution[]; entries: KbEntry[] }) {
  return (
    <div className="space-y-4">
      {solutions.map((s) => <SolutionCard key={s.id} solution={s} entries={entries} />)}
    </div>
  );
}
