'use client';
import { notifierSucces } from '@/components/Toaster';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { DocVersion, KbEntry } from '@/lib/types';
import { replaceDocumentFile } from '@/lib/upload-client';
import { extOf } from '@/lib/file-ext';
import { formatBytes, formatDate, kindLabel } from './ui';
import { useEstAdmin } from './Role';

export default function DocumentVersions({ entry, versions, auteurs, currentBy }: {
  entry: KbEntry;
  versions: DocVersion[];
  auteurs: Record<string, string>;
  currentBy: string | null;
}) {
  const router = useRouter();
  const admin = useEstAdmin();
  const [ouvert, setOuvert] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'' | 'remplacer' | string>('');
  const [error, setError] = useState('');
  const [succes, setSucces] = useState('');

  const nom = (id: string | null) => (id && auteurs[id]) || '—';
  const fileUrl = (v: DocVersion, download = false) =>
    `/api/file/${entry.id}?version=${v.id}${download ? '&download=1' : ''}`;

  const ancienExt = entry.ext.toLowerCase();
  const nouvelExt = file ? extOf(file.name) : '';
  const changeFormat = !!file && nouvelExt !== ancienExt;

  async function remplacer() {
    if (!file) return;
    setBusy('remplacer');
    setError('');
    setSucces('');
    try {
      const v = await replaceDocumentFile(entry.id, file, note);
      setSucces(`Fichier remplacé : la version ${v} est en ligne, l’ancienne est conservée dans l’historique.`);
      setOuvert(false);
      notifierSucces(`Fichier remplacé : version ${v} en ligne.`);
      setFile(null);
      setNote('');
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy('');
  }

  async function restaurer(v: DocVersion) {
    if (!confirm(`Remettre en ligne la version ${v.numero} (${v.filename}) ?\nLa version actuelle sera conservée dans l’historique.`)) return;
    setBusy(v.id);
    setError('');
    setSucces('');
    const r = await fetch(`/api/documents/${entry.id}/restaurer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ versionId: v.id }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy('');
    if (!r.ok) return setError(typeof d.error === 'string' ? d.error : 'Restauration impossible');
    notifierSucces(`Version ${v.numero} remise en ligne.`);
    setSucces(`Version ${v.numero} remise en ligne (nouvelle version ${d.version}).`);
    router.refresh();
  }

  return (
    <div className="card space-y-4 p-5">
      <div className="flex items-center justify-between">
        <div className="eyebrow">Fichier et versions</div>
        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">v{entry.version}</span>
      </div>

      {/* Version courante */}
      <div className="rounded-2xl bg-sand p-3 text-sm">
        <div className="flex items-center gap-2">
          <span className="font-semibold">Version {entry.version}</span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">Actuelle</span>
        </div>
        <p className="mt-1 truncate text-slate-600" title={entry.filename}>{entry.filename}</p>
        <p className="mt-0.5 text-xs text-slate-400">
          En ligne depuis le {formatDate(entry.fileUpdatedAt)}
          {currentBy && auteurs[currentBy] ? ` · ${auteurs[currentBy]}` : ''}
        </p>
        {entry.versionNote && <p className="mt-1.5 text-xs italic text-slate-500">« {entry.versionNote} »</p>}
      </div>

      {succes && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{succes}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {/* Remplacement */}
      {!admin ? null : !ouvert ? (
        <button onClick={() => { setOuvert(true); setSucces(''); }} className="btn-ghost w-full">
          Remplacer le fichier
        </button>
      ) : (
        <div className="space-y-3 rounded-2xl p-3 ring-2 ring-brand-500/20">
          <label className="block cursor-pointer rounded-xl border-2 border-dashed border-slate-200 p-4 text-center text-sm transition hover:border-slate-300 hover:bg-sand">
            {file ? (
              <span className="font-medium text-ink">{file.name} <span className="text-slate-400">· {formatBytes(file.size)}</span></span>
            ) : (
              <span className="text-slate-500">Choisir le nouveau fichier</span>
            )}
            <input type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          {changeFormat && (
            <p className="text-xs text-amber-700">
              Le format change : {kindLabel(entry.kind)} ({ancienExt || '?'}) → .{nouvelExt || '?'}
            </p>
          )}
          <div>
            <label className="label text-xs" htmlFor="note-version">Ce qui change <span className="font-normal text-slate-400">(optionnel)</span></label>
            <input id="note-version" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500}
              placeholder="Ex. : procédure mise à jour pour le firmware 2027" className="input py-2 text-sm" />
          </div>
          <div className="flex gap-2">
            <button onClick={remplacer} disabled={!file || busy === 'remplacer'} className="btn-primary flex-1 py-2">
              {busy === 'remplacer' ? 'Envoi…' : 'Remplacer'}
            </button>
            <button onClick={() => { setOuvert(false); setFile(null); setNote(''); }} disabled={busy === 'remplacer'}
              className="btn py-2 text-slate-600 hover:bg-slate-100">
              Annuler
            </button>
          </div>
          <p className="text-xs text-slate-400">L’ancien fichier reste disponible dans l’historique ci-dessous.</p>
        </div>
      )}

      {/* Historique */}
      {versions.length > 0 && (
        <div className="space-y-2 border-t border-slate-100 pt-4">
          <div className="text-xs font-semibold text-slate-500">Versions précédentes ({versions.length})</div>
          <ol className="space-y-2">
            {versions.map((v) => (
              <li key={v.id} className={`rounded-xl px-3 py-2.5 text-sm ring-1 ring-inset ring-slate-100 ${busy === v.id ? 'opacity-50' : ''}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">Version {v.numero}</span>
                  {v.size != null && <span className="text-xs text-slate-400">{formatBytes(v.size)}</span>}
                </div>
                <p className="truncate text-slate-600" title={v.filename}>{v.filename}</p>
                <p className="text-xs text-slate-400">
                  Du {formatDate(v.onlineAt)} au {formatDate(v.archivedAt)} · remplacée par {nom(v.archivedBy)}
                </p>
                {v.note && <p className="mt-1 text-xs italic text-slate-500">« {v.note} »</p>}
                <div className="mt-2 flex flex-wrap gap-1">
                  <a href={fileUrl(v)} target="_blank" rel="noreferrer" className="rounded-full px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-sand">Ouvrir</a>
                  <a href={fileUrl(v, true)} className="rounded-full px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-sand">Télécharger</a>
                  {admin && (
                    <button onClick={() => restaurer(v)} disabled={!!busy}
                      className="rounded-full px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50">
                      Restaurer
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
