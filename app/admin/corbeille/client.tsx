'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EmptyState, KindBadge, formatDate } from '@/components/ui';
import { notifierSucces } from '@/components/Toaster';

export interface ElementCorbeille {
  type: 'document' | 'solution';
  id: string;
  titre: string;
  detail: string;
  kind: string;
  supprimeLe: string;
  par: string;
}

export default function CorbeilleClient({ elements, jours }: { elements: ElementCorbeille[]; jours: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function agir(e: ElementCorbeille, method: 'POST' | 'DELETE') {
    if (method === 'DELETE' && !confirm(`Supprimer définitivement « ${e.titre} »${e.type === 'document' ? ' et son fichier' : ''} ?\nCette action est irréversible.`)) return;
    setBusy(e.id);
    setError('');
    const r = await fetch('/api/corbeille', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: e.type, id: e.id }),
    });
    setBusy('');
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      return setError(typeof d.error === 'string' ? d.error : 'Opération impossible');
    }
    const quoi = e.type === 'document' ? 'Document' : 'Solution';
    notifierSucces(method === 'POST' ? `${quoi} restauré${e.type === 'solution' ? 'e' : ''}.` : `${quoi} supprimé${e.type === 'solution' ? 'e' : ''} définitivement.`);
    router.refresh();
  }

  if (!elements.length) return <EmptyState title="La corbeille est vide">Rien n’a été supprimé ces {jours} derniers jours.</EmptyState>;

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="card divide-y divide-slate-100">
        {elements.map((e) => {
          const restant = Math.max(0, jours - Math.floor((Date.now() - new Date(e.supprimeLe).getTime()) / 86_400_000));
          return (
            <div key={e.id} className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center ${busy === e.id ? 'opacity-50' : ''}`}>
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {e.type === 'document' ? (
                  <KindBadge kind={e.kind} />
                ) : (
                  <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700">Solution</span>
                )}
                <div className="min-w-0">
                  <div className="truncate font-medium text-ink" title={e.titre}>{e.titre}</div>
                  <div className="text-xs text-slate-500">
                    {e.detail} · supprimé le {formatDate(e.supprimeLe)} par {e.par} ·{' '}
                    <span className={restant <= 5 ? 'font-medium text-amber-600' : ''}>
                      effacé dans {restant} jour{restant > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <button onClick={() => agir(e, 'POST')} disabled={!!busy} className="btn-ghost px-4 py-2 text-sm">Restaurer</button>
                <button onClick={() => agir(e, 'DELETE')} disabled={!!busy} className="rounded-full px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">
                  Supprimer définitivement
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
