'use client';
import Link from 'next/link';
import { useEstAdmin } from './Role';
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
        {admin && (
          <Link href={`/solutions/${solution.id}/modifier`} className="rounded-full px-3 py-1 text-xs font-medium text-slate-400 hover:bg-sand hover:text-slate-700">
            Modifier
          </Link>
        )}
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
    </article>
  );
}
