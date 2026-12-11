'use client';
import { notifierSucces } from '@/components/Toaster';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import BackButton from './BackButton';
import { KindBadge } from './ui';
import { buildIndex, searchFiles } from '@/lib/search';
import { uploadDocument } from '@/lib/upload-client';
import { proposerCategorieEtMotsCles } from '@/lib/suggest-solution';
import type { KbEntry, Solution } from '@/lib/types';

export default function SolutionForm({ entries, categories, solutions, solution }: {
  entries: KbEntry[]; categories: string[]; solutions: Solution[]; solution?: Solution;
}) {
  const router = useRouter();
  const editing = !!solution;
  const [symptom, setSymptom] = useState(solution?.symptom ?? '');
  const [category, setCategory] = useState(solution?.category ?? 'Divers');
  const [keywords, setKeywords] = useState(solution?.keywords.join(', ') ?? '');
  const [steps, setSteps] = useState<string[]>(solution?.steps.length ? solution.steps : ['']);
  const [docs, setDocs] = useState<KbEntry[]>(() => {
    const byId = new Map(entries.map((e) => [e.id, e]));
    return (solution?.documentIds ?? []).map((id) => byId.get(id)).filter((e): e is KbEntry => !!e);
  });
  const [pick, setPick] = useState('');
  // Catégorie et mots-clés proposés automatiquement tant qu'on ne les a pas modifiés à la main
  // (en modification d'une solution existante, on garde ce qui est enregistré).
  const [autoCategorie, setAutoCategorie] = useState(!editing);
  const [autoMotsCles, setAutoMotsCles] = useState(!editing);
  const autres = useMemo(() => solutions.filter((s) => s.id !== solution?.id), [solutions, solution?.id]);

  useEffect(() => {
    if (!autoCategorie && !autoMotsCles) return;
    const t = setTimeout(() => {
      if (!symptom.trim() && !steps.some((x) => x.trim())) return;
      const p = proposerCategorieEtMotsCles({ symptom, steps, docs }, { solutions: autres, categories });
      if (autoCategorie) setCategory(p.category);
      if (autoMotsCles) setKeywords(p.keywords.join(', '));
    }, 250);
    return () => clearTimeout(t);
  }, [symptom, steps, docs, autoCategorie, autoMotsCles, autres, categories]);
  const [busy, setBusy] = useState<'' | 'upload' | 'save' | 'delete'>('');
  const [error, setError] = useState('');

  const ctx = useMemo(() => buildIndex(entries), [entries]);
  const suggestions = useMemo(
    () => (pick.trim() ? searchFiles(pick, ctx).filter((r) => !docs.some((d) => d.id === r.entry.id)).slice(0, 6) : []),
    [pick, ctx, docs],
  );

  const setStep = (i: number, v: string) => setSteps((s) => s.map((x, j) => (j === i ? v : x)));
  const moveStep = (i: number, d: -1 | 1) =>
    setSteps((s) => {
      const c = [...s];
      [c[i], c[i + d]] = [c[i + d], c[i]];
      return c;
    });

  async function handleFiles(list: FileList | null) {
    if (!list?.length) return;
    setBusy('upload');
    setError('');
    try {
      for (const f of Array.from(list)) {
        const doc = await uploadDocument(f, { folder: 'Fichiers ajoutés' });
        setDocs((d) => [...d, doc]);
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy('');
  }

  async function save() {
    setBusy('save');
    setError('');
    const r = await fetch(editing ? `/api/solutions/${solution!.id}` : '/api/solutions', {
      method: editing ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symptom,
        category,
        keywords: keywords.split(',').map((s) => s.trim()).filter(Boolean),
        steps: steps.map((s) => s.trim()).filter(Boolean),
        documentIds: docs.map((d) => d.id),
      }),
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      const fe = d.error?.fieldErrors;
      setError(fe ? Object.values(fe).flat().join(' · ') : typeof d.error === 'string' ? d.error : 'Enregistrement impossible');
      setBusy('');
      return;
    }
    notifierSucces(editing ? 'Solution modifiée.' : 'Solution ajoutée au diagnostic.');
    router.push('/solutions');
    router.refresh();
  }

  async function remove() {
    if (!confirm('Mettre cette solution à la corbeille ?\nVous pourrez la restaurer pendant 30 jours (menu Administration > Corbeille).')) return;
    setBusy('delete');
    const r = await fetch(`/api/solutions/${solution!.id}`, { method: 'DELETE' });
    if (!r.ok) {
      setError('Suppression impossible');
      setBusy('');
      return;
    }
    notifierSucces('Solution mise à la corbeille (restaurable 30 jours).');
    router.push('/solutions');
    router.refresh();
  }

  const canSave = symptom.trim().length >= 3 && steps.some((s) => s.trim()) && !busy;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <BackButton />
      <header>
        <h1 className="text-3xl font-bold tracking-tight">{editing ? 'Modifier la solution' : 'Nouvelle solution'}</h1>
        <p className="mt-2 text-slate-500">Documentez un problème et sa résolution pour ne plus jamais le chercher.</p>
      </header>

      <div className="card space-y-7 p-6 sm:p-8">
        <div>
          <label className="label" htmlFor="symptom">Problème rencontré (symptôme)</label>
          <input id="symptom" value={symptom} onChange={(e) => setSymptom(e.target.value)}
            placeholder="Ex. : l'utilisateur ne peut pas scanner vers son mail" className="input text-lg" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="category">Catégorie</label>
            <select id="category" value={category} onChange={(e) => { setCategory(e.target.value); setAutoCategorie(false); }} className="input">
              {[...new Set([...categories, category])].map((c) => <option key={c}>{c}</option>)}
            </select>
            <AutoHint auto={autoCategorie} actif={!!symptom.trim()} onAuto={() => setAutoCategorie(true)} />
          </div>
          <div>
            <label className="label" htmlFor="keywords">Mots-clés</label>
            <input id="keywords" value={keywords}
              onChange={(e) => { setKeywords(e.target.value); setAutoMotsCles(!e.target.value.trim()); }}
              placeholder="scan, mail, smtp" className="input" />
            <AutoHint auto={autoMotsCles} actif={!!symptom.trim()} onAuto={() => setAutoMotsCles(true)} />
          </div>
        </div>

        <div>
          <span className="label">Étapes de résolution</span>
          <ol className="space-y-2">
            {steps.map((s, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sand text-xs font-bold text-slate-500">{i + 1}</span>
                <input value={s} onChange={(e) => setStep(i, e.target.value)} placeholder={`Étape ${i + 1}…`} className="input py-2.5"
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setSteps((x) => [...x.slice(0, i + 1), '', ...x.slice(i + 1)]); } }} />
                <div className="flex shrink-0 text-slate-400">
                  <button type="button" disabled={i === 0} onClick={() => moveStep(i, -1)} className="rounded-lg px-1.5 py-1 hover:bg-sand hover:text-slate-700 disabled:opacity-30" aria-label="Monter">↑</button>
                  <button type="button" disabled={i === steps.length - 1} onClick={() => moveStep(i, 1)} className="rounded-lg px-1.5 py-1 hover:bg-sand hover:text-slate-700 disabled:opacity-30" aria-label="Descendre">↓</button>
                  <button type="button" disabled={steps.length === 1} onClick={() => setSteps(steps.filter((_, j) => j !== i))} className="rounded-lg px-1.5 py-1 hover:bg-red-50 hover:text-red-600 disabled:opacity-30" aria-label="Supprimer l'étape">✕</button>
                </div>
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => setSteps([...steps, ''])} className="mt-3 text-sm font-medium text-brand-600 hover:underline">+ Ajouter une étape</button>
        </div>

        <div>
          <span className="label">Documents liés</span>
          {docs.length > 0 && (
            <ul className="mb-3 space-y-1.5">
              {docs.map((d) => (
                <li key={d.id} className="flex items-center gap-3 rounded-xl bg-sand px-3 py-2 text-sm">
                  <KindBadge kind={d.kind} />
                  <span className="flex-1 truncate font-medium">{d.title}</span>
                  <button type="button" onClick={() => setDocs(docs.filter((x) => x.id !== d.id))} className="text-slate-400 hover:text-red-600" aria-label="Retirer">✕</button>
                </li>
              ))}
            </ul>
          )}
          <div className="relative">
            <input value={pick} onChange={(e) => setPick(e.target.value)} placeholder="Rechercher un document existant…" className="input" />
            {suggestions.length > 0 && (
              <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-2xl bg-white p-1 shadow-lift ring-1 ring-black/5">
                {suggestions.map((r) => (
                  <li key={r.entry.id}>
                    <button type="button" onClick={() => { setDocs([...docs, r.entry]); setPick(''); }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-sand">
                      <KindBadge kind={r.entry.kind} />
                      <span className="truncate">{r.entry.title}</span>
                      <span className="ml-auto shrink-0 text-xs text-slate-400">{r.entry.folder}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <label className="mt-2 inline-flex cursor-pointer items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
            {busy === 'upload' ? 'Envoi en cours…' : '+ Joindre un nouveau fichier'}
            <input type="file" multiple className="hidden" disabled={!!busy} onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }} />
          </label>
        </div>

        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
          {editing && (
            <button onClick={remove} disabled={!!busy} className="btn-danger">{busy === 'delete' ? 'Suppression…' : 'Supprimer'}</button>
          )}
          <div className="flex-1" />
          <button onClick={() => router.back()} className="btn text-slate-600 hover:bg-slate-100">Annuler</button>
          <button onClick={save} disabled={!canSave} className="btn-primary px-7">
            {busy === 'save' ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Indique qu'un champ est rempli automatiquement, ou propose de revenir à la proposition. */
function AutoHint({ auto, actif, onAuto }: { auto: boolean; actif: boolean; onAuto: () => void }) {
  if (auto) {
    return actif ? <p className="mt-1.5 text-xs text-slate-400">✨ Proposé d’après le symptôme et les étapes, modifiable</p> : null;
  }
  return (
    <button type="button" onClick={onAuto} className="mt-1.5 text-xs font-medium text-brand-600 hover:underline">
      ✨ Proposer automatiquement
    </button>
  );
}
