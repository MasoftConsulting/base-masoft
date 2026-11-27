'use client';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import SolutionCard from '@/components/SolutionCard';
import type { Solution, KbEntry } from '@/lib/types';

export default function SolutionsClient({ solutions, entries }: { solutions: Solution[], entries: KbEntry[] }) {
  // Par défaut, on affiche la catégorie "Toutes"
  const [selectedCat, setSelectedCat] = useState<string>('Toutes');

  // On récupère toutes les catégories existantes (Divers, Scan, Sécurité...)
  const categories = useMemo(() => ['Toutes', ...new Set(solutions.map(s => s.category ?? 'Divers'))], [solutions]);

  // On filtre les solutions selon le bouton cliqué
  const filtered = solutions.filter(s => selectedCat === 'Toutes' || (s.category ?? 'Divers') === selectedCat);

  return (
    <div className="space-y-8">
      <header className="flex items-center justify-between">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">🩺 Diagnostics</h1>
          <p className="text-slate-500">Solutions étape par étape pour résoudre les problèmes.</p>
        </div>
        <Link href="/new" className="rounded-full bg-[#1A1A1A] px-6 py-3 text-sm font-medium text-white hover:bg-slate-800 transition">
          ➕ Créer une solution
        </Link>
      </header>

      {/* LES BOUTONS DE FILTRE */}
      <div className="flex flex-wrap gap-2">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setSelectedCat(cat)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              selectedCat === cat 
                ? 'bg-[#1A1A1A] text-white' // Bouton actif (noir)
                : 'bg-white text-slate-600 hover:bg-slate-100' // Boutons inactifs (blancs)
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* LA LISTE DES DIAGNOSTICS FILTRÉS */}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map(s => (
          <SolutionCard key={s.id} solution={s} entries={entries} />
        ))}
        {filtered.length === 0 && (
          <p className="col-span-2 text-slate-500 bg-white p-8 rounded-3xl text-center">
            Aucun diagnostic dans cette catégorie pour l'instant.
          </p>
        )}
      </div>
    </div>
  );
}