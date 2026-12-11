'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { KindBadge } from '@/components/ui';
import { notifierSucces } from '@/components/Toaster';

export type DocAcces = { id: string; titre: string; dossier: string; kind: string };
export type SolAcces = { id: string; symptome: string; categorie: string; documentIds: string[] };
export type Choix = { dossiers: string[]; documents: string[]; solutions: string[] };
/** Accès reçus des groupes : élément → noms des groupes qui le donnent. */
export type Herites = { dossiers: Record<string, string[]>; documents: Record<string, string[]>; solutions: Record<string, string[]> };

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const viaGroupes = (noms: string[] | undefined) => (noms?.length ? `via ${noms.length > 1 ? 'les groupes' : 'le groupe'} ${noms.join(', ')}` : '');

/**
 * Écran de choix des accès (dossiers, documents, solutions) d'un membre ou d'un groupe.
 * `herites` : ce qu'un membre reçoit déjà de ses groupes, affiché coché et grisé.
 */
export default function AccesEditor({ endpoint, sujet, nomSucces, documents, solutions, initial, herites, emailActif = false }: {
  endpoint: string;
  /** L'envoi d'e-mails est configuré : propose de prévenir les membres concernés. */
  emailActif?: boolean;
  /** Début de la phrase du résumé, ex. « Jean Dupont » ou « Les membres du groupe Techniciens ». */
  sujet: { texte: string; pluriel: boolean };
  nomSucces: string;
  documents: DocAcces[];
  solutions: SolAcces[];
  initial: Choix;
  herites?: Herites;
}) {
  const router = useRouter();
  const h: Herites = herites ?? { dossiers: {}, documents: {}, solutions: {} };
  const [dossiers, setDossiers] = useState(() => new Set(initial.dossiers));
  const [docs, setDocs] = useState(() => new Set(initial.documents));
  const [sols, setSols] = useState(() => new Set(initial.solutions));
  const [prevenir, setPrevenir] = useState(true);
  // Dernier état enregistré, pour savoir s'il reste des changements à enregistrer
  const [base, setBase] = useState(initial);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const parDossier = useMemo(() => {
    const m = new Map<string, DocAcces[]>();
    for (const d of documents) m.set(d.dossier, [...(m.get(d.dossier) ?? []), d]);
    return [...m].sort(([a], [b]) => a.localeCompare(b, 'fr'));
  }, [documents]);

  const dossierOk = (d: string) => dossiers.has(d) || !!h.dossiers[d];
  const solOk = (s: string) => sols.has(s) || !!h.solutions[s];

  // Documents visibles via une solution (cochée ou reçue d'un groupe)
  const viaSolution = useMemo(() => {
    const ids = new Set<string>();
    for (const s of solutions) if (sols.has(s.id) || h.solutions[s.id]) s.documentIds.forEach((d) => ids.add(d));
    return ids;
  }, [solutions, sols, h.solutions]);

  const visibles = documents.filter((d) => dossierOk(d.dossier) || docs.has(d.id) || h.documents[d.id] || viaSolution.has(d.id)).length;
  const nbSolutions = solutions.filter((s) => solOk(s.id)).length;
  const modifie =
    [...dossiers].sort().join('|') !== [...base.dossiers].sort().join('|') ||
    [...docs].sort().join('|') !== [...base.documents].sort().join('|') ||
    [...sols].sort().join('|') !== [...base.solutions].sort().join('|');

  const bascule = <T,>(set: Set<T>, setter: (s: Set<T>) => void, v: T) => {
    const n = new Set(set);
    if (n.has(v)) n.delete(v); else n.add(v);
    setter(n);
  };

  const filtre = sansAccents(q.trim());
  const correspond = (texte: string) => !filtre || sansAccents(texte).includes(filtre);

  async function enregistrer() {
    setBusy(true);
    setError('');
    const r = await fetch(endpoint, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dossiers: [...dossiers], documents: [...docs], solutions: [...sols], prevenir: emailActif && prevenir }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setError(typeof d.error === 'string' ? d.error : 'Enregistrement impossible');
    setBase({ dossiers: [...dossiers], documents: [...docs], solutions: [...sols] });
    notifierSucces(`Accès ${nomSucces} enregistrés.${d.prevenus ? ` ${d.prevenus} membre${d.prevenus > 1 ? 's' : ''} prévenu${d.prevenus > 1 ? 's' : ''} par e-mail.` : ''}`);
    router.refresh();
  }

  return (
    <div className="space-y-6 pb-24">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un dossier, un document ou une solution…" className="input" />

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        {/* Documents, par dossier */}
        <section className="card space-y-4 p-5">
          <div>
            <h2 className="text-lg font-bold">Documents</h2>
            <p className="text-sm text-slate-500">
              Cochez un dossier entier (les documents ajoutés plus tard y seront inclus) ou des documents un par un.
            </p>
          </div>
          {parDossier.map(([dossier, liste]) => {
            const herite = viaGroupes(h.dossiers[dossier]);
            const dossierCoche = dossierOk(dossier);
            const affiches = correspond(dossier) ? liste : liste.filter((d) => correspond(d.titre));
            if (!affiches.length) return null;
            return (
              <div key={dossier} className="rounded-2xl bg-sand/60 p-3">
                <label className={`flex items-center gap-3 rounded-xl px-2 py-1.5 ${herite ? 'opacity-70' : 'cursor-pointer hover:bg-white'}`}>
                  <input type="checkbox" disabled={!!herite} checked={dossierCoche}
                    onChange={() => bascule(dossiers, setDossiers, dossier)} className="h-4 w-4 accent-brand-600" />
                  <span className="flex-1 font-semibold text-ink">📁 {dossier}</span>
                  {herite && <span className="text-[11px] font-medium text-brand-700">{herite}</span>}
                  <span className="text-xs text-slate-400">{liste.length} doc.</span>
                </label>
                <ul className="mt-1 space-y-0.5 pl-6">
                  {affiches.map((d) => {
                    const herDoc = viaGroupes(h.documents[d.id]);
                    const bloque = dossierCoche || !!herDoc;
                    const via = dossierCoche ? 'via le dossier' : herDoc || (viaSolution.has(d.id) ? 'via une solution' : '');
                    return (
                      <li key={d.id}>
                        <label className={`flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm ${bloque ? 'opacity-60' : 'cursor-pointer hover:bg-white'}`}>
                          <input type="checkbox" disabled={bloque} checked={bloque || docs.has(d.id)}
                            onChange={() => bascule(docs, setDocs, d.id)} className="h-4 w-4 accent-brand-600" />
                          <KindBadge kind={d.kind} />
                          <span className="min-w-0 flex-1 truncate" title={d.titre}>{d.titre}</span>
                          {via && <span className="shrink-0 text-[11px] text-slate-400">{via}</span>}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {!documents.length && <p className="text-sm text-slate-400">Aucun document pour l’instant.</p>}
        </section>

        {/* Solutions */}
        <section className="card h-fit space-y-4 p-5">
          <div>
            <h2 className="text-lg font-bold">Solutions (diagnostics)</h2>
            <p className="text-sm text-slate-500">Une solution cochée rend aussi visibles les documents qui y sont liés.</p>
          </div>
          <ul className="space-y-0.5">
            {solutions.filter((s) => correspond(s.symptome) || correspond(s.categorie)).map((s) => {
              const herite = viaGroupes(h.solutions[s.id]);
              return (
                <li key={s.id}>
                  <label className={`flex items-center gap-3 rounded-xl px-2 py-2 text-sm ${herite ? 'opacity-70' : 'cursor-pointer hover:bg-sand'}`}>
                    <input type="checkbox" disabled={!!herite} checked={solOk(s.id)}
                      onChange={() => bascule(sols, setSols, s.id)} className="h-4 w-4 accent-brand-600" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-ink">{s.symptome}</span>
                      <span className="text-xs text-slate-400">
                        {s.categorie}{s.documentIds.length ? ` · ${s.documentIds.length} document${s.documentIds.length > 1 ? 's' : ''} lié${s.documentIds.length > 1 ? 's' : ''}` : ''}
                        {herite && <span className="font-medium text-brand-700"> · {herite}</span>}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
            {!solutions.length && <li className="text-sm text-slate-400">Aucune solution pour l’instant.</li>}
          </ul>
        </section>
      </div>

      {/* Barre d'enregistrement */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <p className="flex-1 text-sm text-slate-600">
            <strong className="text-ink">{sujet.texte}</strong> {sujet.pluriel ? 'pourront' : 'pourra'} lire{' '}
            <strong className="text-ink">{visibles}</strong> document{visibles > 1 ? 's' : ''} et{' '}
            <strong className="text-ink">{nbSolutions}</strong> solution{nbSolutions > 1 ? 's' : ''}.
            {error && <span role="alert" className="ml-2 text-red-600">{error}</span>}
          </p>
          {emailActif && (
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={prevenir} onChange={(e) => setPrevenir(e.target.checked)} className="h-4 w-4 accent-brand-600" />
              Prévenir par e-mail des nouveaux contenus
            </label>
          )}
          <button onClick={enregistrer} disabled={busy || !modifie} className="btn-primary px-6 py-2.5">
            {busy ? 'Enregistrement…' : modifie ? 'Enregistrer les accès' : 'Enregistré'}
          </button>
        </div>
      </div>
    </div>
  );
}
