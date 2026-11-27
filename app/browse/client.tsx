'use client';
import { useState, useMemo } from 'react';
import FileCard from '@/components/FileCard';
import type { KbEntry } from '@/lib/types';

export default function BrowseClient({ entries }: { entries: KbEntry[] }) {
  const [selectedFolder, setSelectedFolder] = useState<string>('Tous');

  const folders = useMemo(() => {
    const allFolders = entries.map(e => e.folder).filter(Boolean);
    return ['Tous', ...new Set(allFolders)];
  }, [entries]);

  const filtered = entries.filter(e => 
    e.kind !== 'folder' && 
    (selectedFolder === 'Tous' || e.folder === selectedFolder)
  );

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">🗂️ Tous les documents</h1>
        <p className="text-slate-500">Parcourez vos fichiers par catégorie.</p>
      </header>

      {/* LES BOUTONS DE FILTRE (Dossiers) */}
      <div className="flex flex-wrap gap-2">
        {folders.map(folder => (
          <button
            key={folder}
            onClick={() => setSelectedFolder(folder)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              selectedFolder === folder 
                ? 'bg-[#1A1A1A] text-white' 
                : 'bg-white text-slate-600 hover:bg-slate-100' 
            }`}
          >
            {folder}
          </button>
        ))}
      </div>

      {/* LA LISTE DES DOCUMENTS FILTRÉS */}
      <div className="space-y-2 bg-white rounded-3xl p-4 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
        {filtered.map(entry => (
          <FileCard key={entry.id} entry={entry} matchedTags={[]} />
        ))}
        
        {filtered.length === 0 && (
          <p className="text-slate-500 p-8 text-center">
            Aucun document dans ce dossier pour l'instant.
          </p>
        )}
      </div>
    </div>
  );
}