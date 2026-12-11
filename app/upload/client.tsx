'use client';
import { notifierSucces } from '@/components/Toaster';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import BackButton from '@/components/BackButton';
import CaseConfidentiel from '@/components/CaseConfidentiel';
import FolderCombobox from '@/components/FolderCombobox';
import { formatBytes } from '@/components/ui';
import { createDocument, proposeDescription, removeFromStorage, uploadToStorage } from '@/lib/upload-client';

type Item = {
  key: number;
  file: File;
  /** televersement → pret → enregistrement → ok (ou erreur) */
  status: 'televersement' | 'pret' | 'enregistrement' | 'ok' | 'erreur';
  storagePath?: string;
  error?: string;
  id?: string;
  desc: string;
  /** l'utilisateur a modifié la description : une proposition tardive ne l'écrase pas */
  edited: boolean;
  ia: 'attente' | 'lecture' | 'proposee' | 'indisponible';
  /** origine de la proposition : IA (Claude) ou brouillon assemblé sans IA */
  source?: 'ia' | 'brouillon';
  iaMessage?: string;
};

let nextKey = 1;

export default function UploadClient({ folders }: { folders: string[] }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [folder, setFolder] = useState('Fichiers ajoutés');
  const [confidentiel, setConfidentiel] = useState(false);
  const [title, setTitle] = useState('');
  const [drag, setDrag] = useState(false);
  const [running, setRunning] = useState(false);

  // Fichiers envoyés mais pas enregistrés : supprimés si on quitte la page.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const folderRef = useRef(folder);
  folderRef.current = folder;
  useEffect(
    () => () => {
      const orphelins = itemsRef.current.filter((i) => i.storagePath && i.status !== 'ok').map((i) => i.storagePath!);
      orphelins.forEach((p) => void removeFromStorage(p).catch(() => {}));
    },
    [],
  );

  const patch = (key: number, p: Partial<Item> | ((it: Item) => Partial<Item>)) =>
    setItems((list) => list.map((x) => (x.key === key ? { ...x, ...(typeof p === 'function' ? p(x) : p) } : x)));

  async function proposer(key: number, storagePath: string, file: File) {
    patch(key, { ia: 'lecture', iaMessage: undefined });
    try {
      const { description, source } = await proposeDescription(storagePath, file.name, folderRef.current.trim() || undefined);
      patch(key, (it) => (it.edited ? { ia: 'proposee', source } : { ia: 'proposee', source, desc: description }));
    } catch (e) {
      patch(key, { ia: 'indisponible', iaMessage: (e as Error).message });
    }
  }

  async function preparer(item: Item) {
    try {
      const storagePath = await uploadToStorage(item.file);
      // Retiré de la liste pendant l'envoi : on supprime le fichier aussitôt.
      if (!itemsRef.current.some((i) => i.key === item.key)) return void removeFromStorage(storagePath).catch(() => {});
      patch(item.key, { status: 'pret', storagePath });
      void proposer(item.key, storagePath, item.file);
    } catch (e) {
      patch(item.key, { status: 'erreur', error: (e as Error).message, ia: 'indisponible' });
    }
  }

  function add(list: FileList | null) {
    if (!list?.length) return;
    const nouveaux: Item[] = Array.from(list).map((file) => ({
      key: nextKey++, file, status: 'televersement', desc: '', edited: false, ia: 'attente',
    }));
    setItems((it) => [...it, ...nouveaux]);
    nouveaux.forEach((n) => void preparer(n));
  }

  function retirer(item: Item) {
    setItems((list) => list.filter((x) => x.key !== item.key));
    if (item.storagePath) void removeFromStorage(item.storagePath).catch(() => {});
  }

  async function start() {
    setRunning(true);
    let lastId = '';
    let failed = false;
    let nb = 0;
    const seul = items.length === 1;
    for (const it of items) {
      if (it.status === 'ok' || !it.storagePath) continue;
      patch(it.key, { status: 'enregistrement', error: undefined });
      try {
        const doc = await createDocument(it.file, it.storagePath, {
          title: seul ? title : undefined,
          description: it.desc.trim(),
          folder: folder.trim() || 'Fichiers ajoutés',
          confidentiel,
        });
        patch(it.key, { status: 'ok', id: doc.id });
        lastId = doc.id;
        nb++;
      } catch (e) {
        // Le serveur a supprimé le fichier envoyé : il faudra le redéposer.
        patch(it.key, { status: 'erreur', storagePath: undefined, error: (e as Error).message });
        failed = true;
      }
    }
    setRunning(false);
    if (nb) notifierSucces(nb > 1 ? `${nb} documents ajoutés à la base.` : 'Document ajouté à la base.');
    if (!failed) {
      router.push(seul && lastId ? `/f/${lastId}` : '/browse');
      router.refresh();
    }
  }

  const aEnregistrer = items.filter((i) => i.status !== 'ok');
  const envoiEnCours = items.some((i) => i.status === 'televersement');
  const lectureEnCours = items.some((i) => i.ia === 'lecture');
  const pretes = aEnregistrer.filter((i) => i.storagePath);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <BackButton />
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Ajouter des documents</h1>
        <p className="mt-2 text-slate-500">
          PDF, Word, Excel, images, vidéos… Dès l'envoi, chaque document est lu et une description vous est proposée,
          que vous pouvez modifier avant d'enregistrer.
        </p>
      </header>

      <div className="card space-y-6 p-6 sm:p-8">
        <label
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
          className={`block cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${
            drag ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-slate-300 hover:bg-sand'
          }`}
        >
          <span className="block font-medium text-slate-700">Glissez vos fichiers ici</span>
          <span className="mt-1 block text-sm text-slate-400">ou cliquez pour parcourir</span>
          <input type="file" multiple className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="folder">Dossier</label>
            <FolderCombobox id="folder" value={folder} onChange={setFolder} options={[...folders, 'Fichiers ajoutés']} disabled={running} />
          </div>
          {items.length <= 1 && (
            <div>
              <label className="label" htmlFor="title">Titre <span className="font-normal text-slate-400">(optionnel)</span></label>
              <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. : Catalogue MASC 2026" className="input" />
            </div>
          )}
        </div>

        <CaseConfidentiel checked={confidentiel} onChange={setConfidentiel} disabled={running} pluriel={items.length > 1} />

        {items.length > 0 && (
          <ul className="space-y-3">
            {items.map((it) => (
              <li key={it.key} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center gap-3 text-sm">
                  <span className="flex-1 truncate font-medium">{it.file.name}</span>
                  <span className="shrink-0 text-xs text-slate-400">{formatBytes(it.file.size)}</span>
                  <span className={`shrink-0 text-xs font-semibold ${
                    { televersement: 'text-brand-600', pret: 'text-slate-400', enregistrement: 'text-brand-600', ok: 'text-emerald-600', erreur: 'text-red-600' }[it.status]
                  }`}>
                    {{ televersement: 'Envoi…', pret: 'Prêt', enregistrement: 'Enregistrement…', ok: 'Ajouté', erreur: 'Échec' }[it.status]}
                  </span>
                  {it.status !== 'ok' && it.status !== 'enregistrement' && !running && (
                    <button onClick={() => retirer(it)} className="text-slate-400 hover:text-red-600" aria-label="Retirer">✕</button>
                  )}
                </div>

                {it.error && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{it.error}</p>}

                {it.status !== 'erreur' && it.status !== 'ok' && (
                  <div className="mt-3">
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <label className="text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor={`desc-${it.key}`}>
                        Description
                      </label>
                      <EtatIa it={it} onRelancer={() => {
                        if (!it.storagePath) return;
                        patch(it.key, { edited: false });
                        void proposer(it.key, it.storagePath, it.file);
                      }} disabled={running} />
                    </div>
                    <textarea
                      id={`desc-${it.key}`}
                      value={it.desc}
                      onChange={(e) => patch(it.key, { desc: e.target.value, edited: true })}
                      rows={4}
                      disabled={running}
                      placeholder={it.ia === 'lecture' || it.ia === 'attente'
                        ? "Lecture du document, la proposition va s'afficher ici…"
                        : "À quoi sert ce document ? Dans quel cas l'utiliser ?"}
                      className={`input ${it.ia === 'lecture' && !it.desc ? 'animate-pulse' : ''}`}
                    />
                    {it.ia === 'indisponible' && it.iaMessage && (
                      <p className="mt-1 text-xs text-slate-400">{it.iaMessage} Vous pouvez saisir la description vous-même.</p>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <button onClick={start} disabled={!pretes.length || envoiEnCours || lectureEnCours || running} className="btn-primary w-full py-3">
          {running
            ? 'Enregistrement…'
            : envoiEnCours
              ? 'Envoi des fichiers…'
              : lectureEnCours
                ? "Préparation des descriptions…"
                : pretes.length > 1 ? `Ajouter ${pretes.length} fichiers` : 'Ajouter à la base'}
        </button>
      </div>
    </div>
  );
}

function EtatIa({ it, onRelancer, disabled }: { it: Item; onRelancer: () => void; disabled: boolean }) {
  if (it.ia === 'attente' || it.ia === 'lecture') {
    return (
      <span className="flex items-center gap-1.5 text-xs text-brand-600">
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
        {it.ia === 'attente' ? 'Envoi…' : 'Lecture du document…'}
      </span>
    );
  }
  if (!it.storagePath) return null;
  if (it.ia === 'proposee' && it.source === 'brouillon') {
    return <span className="text-xs text-slate-400">Brouillon automatique, à relire et compléter</span>;
  }
  return (
    <button type="button" onClick={onRelancer} disabled={disabled} className="text-xs font-medium text-brand-600 hover:text-brand-800 disabled:opacity-50">
      {it.ia === 'proposee' ? '✨ Proposer une autre description' : '✨ Réessayer la proposition'}
    </button>
  );
}
