'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { buildIndex, searchFiles, diagnose } from '@/lib/search';
import type { KbEntry, Solution } from '@/lib/types';
import FileCard from './FileCard';
import SolutionCard from './SolutionCard';

export default function SearchExperience({ entries, solutions }: { entries: KbEntry[]; solutions: Solution[] }) {
  const [q, setQ] = useState('');
  const [folder, setFolder] = useState('');
  const [activeTab, setActiveTab] = useState<'docs' | 'solutions'>('docs');
  const ctx = useMemo(() => buildIndex(entries), [entries]);

  const folders = useMemo(() => [...new Set(entries.map((e) => e.folder))].sort(), [entries]);
  
  const fileResults = useMemo(
    () => searchFiles(q, ctx, { folder: folder || undefined }).slice(0, 50),
    [q, ctx, folder]
  );
  const solResults = useMemo(() => diagnose(q, solutions), [q, solutions]);

  const showSolutions = activeTab === 'solutions' && q;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white p-2 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher un symptôme, un document, un mot-clé..."
          className="w-full rounded-2xl bg-transparent px-4 py-4 text-lg outline-none placeholder:text-slate-300"
        />
      </div>

      {/* Onglets Documents / Solutions */}
      {q && (
        <div className="flex gap-2">
          <button onClick={() => setActiveTab('docs')} className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${activeTab === 'docs' ? 'bg-[#1A1A1A] text-white' : 'bg-white text-slate-600'}`}>
            📄 Documents ({fileResults.length})
          </button>
          <button onClick={() => setActiveTab('solutions')} className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${activeTab === 'solutions' ? 'bg-[#1A1A1A] text-white' : 'bg-white text-slate-600'}`}>
            🩺 Solutions ({solResults.length})
          </button>
        </div>
      )}

      {/* Filtres par dossier (seulement si on cherche des docs) */}
      {!showSolutions && (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setFolder('')} className={`rounded-full px-4 py-2 text-sm font-medium transition ${!folder ? 'bg-slate-200 text-black' : 'bg-white text-slate-500'}`}>Tous</button>
          {folders.map(f => (
            <button key={f} onClick={() => setFolder(f)} className={`rounded-full px-4 py-2 text-sm font-medium transition ${folder === f ? 'bg-slate-200 text-black' : 'bg-white text-slate-500'}`}>
              {f}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-4">
        {showSolutions ? (
          solResults.map((r) => <SolutionCard key={r.solution.id} solution={r.solution} entries={entries} />)
        ) : (
          <div className="bg-white rounded-3xl p-4 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
            {fileResults.map((r) => <FileCard key={r.entry.id} entry={r.entry} matchedTags={r.matchedTags} />)}
            {fileResults.length === 0 && <p className="text-center text-slate-500 p-8">Aucun document trouvé.</p>}
          </div>
        )}
      </div>
    </div>
  );
}