'use client';
import { useMemo, useState } from 'react';
import FileCard from '@/components/FileCard';
import { EmptyState, kindLabel } from '@/components/ui';
import { buildIndex, searchFiles } from '@/lib/search';
import type { KbEntry } from '@/lib/types';

export default function BrowseClient({ entries, onlyUndescribed = false }: { entries: KbEntry[]; onlyUndescribed?: boolean }) {
  const [folder, setFolder] = useState('');
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [undescribed, setUndescribed] = useState(onlyUndescribed);

  const pool = useMemo(() => (undescribed ? entries.filter((e) => !e.description) : entries), [entries, undescribed]);
  const ctx = useMemo(() => buildIndex(pool), [pool]);

  const count = (list: KbEntry[], key: 'folder' | 'kind') =>
    list.reduce<Record<string, number>>((acc, e) => ((acc[e[key]] = (acc[e[key]] ?? 0) + 1), acc), {});
  const folders = useMemo(() => Object.entries(count(pool, 'folder')).sort(([a], [b]) => a.localeCompare(b)), [pool]);
  const kinds = useMemo(() => Object.entries(count(pool, 'kind')).sort((a, b) => b[1] - a[1]), [pool]);

  const results = useMemo(
    () => searchFiles(q, ctx, { folder: folder || undefined, kind: kind || undefined }),
    [q, ctx, folder, kind],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <aside className="space-y-6">
        <div>
          <div className="eyebrow mb-2 px-3">Dossiers</div>
          <ul className="flex gap-1 overflow-x-auto lg:flex-col">
            {[['', pool.length] as [string, number], ...folders].map(([f, n]) => (
              <li key={f || 'tous'} className="shrink-0">
                <button
                  onClick={() => setFolder(f)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
                    folder === f ? 'bg-ink text-white' : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  <span className="truncate">{f || 'Tous'}</span>
                  <span className={`text-xs ${folder === f ? 'text-white/60' : 'text-slate-400'}`}>{n}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <label className="flex cursor-pointer items-center gap-2 px-3 text-sm text-slate-600">
          <input type="checkbox" checked={undescribed} onChange={(e) => setUndescribed(e.target.checked)} className="rounded accent-brand-600" />
          Sans description uniquement
        </label>
      </aside>

      <div className="min-w-0 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filtrer par titre, contenu, tag…"
            className="input flex-1 bg-white"
          />
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="input bg-white sm:w-44" aria-label="Type de fichier">
            <option value="">Tous les types</option>
            {kinds.map(([k, n]) => (
              <option key={k} value={k}>{kindLabel(k)} ({n})</option>
            ))}
          </select>
        </div>

        {results.length ? (
          <div className="card p-2">
            {results.map((r) => (
              <FileCard key={r.entry.id} entry={r.entry} matchedTags={r.matchedTags} snippet={q ? r.snippet : undefined} />
            ))}
          </div>
        ) : (
          <EmptyState title="Aucun document">Modifiez les filtres ou la recherche.</EmptyState>
        )}
      </div>
    </div>
  );
}
