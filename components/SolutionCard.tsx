'use client';
import Link from 'next/link';
import { useEstAdmin } from './Role';
import { useState } from 'react';
import FavoriBouton from './FavoriBouton';
import type { Solution, KbEntry } from '@/lib/types';
import { KindBadge } from './ui';

export default function SolutionCard({ solution, entries, compact = false }: {
  solution: Solution; entries: KbEntry[]; compact?: boolean;
}) {
  const admin = useEstAdmin();
  const byId = new Map(entries.map((e) => [e.id, e]));
  const files = solution.documentIds.map((id) => byId.get(id)).filter((e): e is KbEntry => !!e);

  return (
    <article className="card flex flex-col p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-700">
            {solution.category}
          </span>
          {solution.source === 'user' && (
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-brand-700">Équipe</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {admin && (
            <Link href={`/solutions/${solution.id}/modifier`} className="rounded-full px-3 py-1 text-xs font-medium text-slate-400 hover:bg-sand hover:text-slate-700">
              Modifier
            </Link>
          )}
          <FavoriBouton solutionId={solution.id} initial={solution.favori} compact />
        </div>
      </div>

      <h3 className="text-lg font-bold leading-snug text-ink">{solution.symptom}</h3>

      <ol className={`mt-4 space-y-2.5 text-sm text-slate-600 ${compact ? 'line-clamp-4' : ''}`}>
        {solution.steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sand text-[11px] font-bold text-slate-500">{i + 1}</span>
            <span className="pt-px">{s}</span>
          </li>
        ))}
      </ol>

      <div className="flex-1" />
      {files.length > 0 && (
        <div className="mt-6 flex flex-col gap-1 border-t border-slate-100 pt-4">
          {files.map((f) => (
            <Link key={f.id} href={`/f/${f.id}`} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-sand">
              <KindBadge kind={f.kind} />
              <span className="truncate font-medium">{f.title}</span>
            </Link>
          ))}
        </div>
      )}
      <Avis solution={solution} admin={admin} />
    </article>
  );
}

/** « Cette solution vous a-t-elle aidé ? » */
function Avis({ solution, admin }: { solution: Solution; admin: boolean }) {
  const [mon, setMon] = useState(solution.monAvis);
  const [erreur, setErreur] = useState(false);

  async function voter(utile: boolean) {
    const avant = mon;
    setMon(utile);
    setErreur(false);
    const r = await fetch(`/api/solutions/${solution.id}/avis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ utile }),
    });
    if (!r.ok) {
      setMon(avant);
      setErreur(true);
    }
  }

  // Totaux (admin) : on tient compte du vote qu'on vient de donner ou de changer
  const t = solution.avis && { ...solution.avis };
  if (t && mon !== solution.monAvis) {
    if (solution.monAvis === true) t.oui--;
    if (solution.monAvis === false) t.non--;
    if (mon === true) t.oui++;
    if (mon === false) t.non++;
  }

  const bouton = (utile: boolean, texte: string) => (
    <button
      onClick={() => voter(utile)}
      aria-pressed={mon === utile}
      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
        mon === utile
          ? utile ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-white'
          : 'bg-sand text-slate-600 hover:bg-slate-200'
      }`}
    >
      {texte}
    </button>
  );

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
      <span className="mr-1">{mon === null ? 'Cette solution vous a-t-elle aidé ?' : 'Merci pour votre avis !'}</span>
      {bouton(true, 'Oui')}
      {bouton(false, 'Non')}
      {erreur && <span className="text-red-600">Avis non enregistré</span>}
      {admin && t && (t.oui + t.non > 0) && (
        <span className="ml-auto font-medium" title="Avis de l’équipe">
          <span className="text-emerald-700">{t.oui} oui</span> · <span className="text-slate-600">{t.non} non</span>
        </span>
      )}
    </div>
  );
}
