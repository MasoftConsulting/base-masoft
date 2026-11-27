import Link from 'next/link';
import type { Solution, KbEntry } from '@/lib/types';

export default function SolutionCard({ solution, entries }: { solution: Solution; entries: KbEntry[] }) {
  const files = entries.filter((e) => solution.files.includes(e.relativePath));
  return (
    <div className="rounded-3xl bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Solution</span>
        {solution.source === 'user' && (
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-600">À MOI</span>
        )}
      </div>
      <h3 className="text-xl font-bold text-[#1A1A1A]">{solution.symptom}</h3>
      <ol className="mt-4 space-y-2 text-sm text-slate-600 list-decimal pl-4">
        {solution.steps.map((s, i) => (
          <li key={i} className="pl-1">{s}</li>
        ))}
      </ol>
      {files.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {files.map((f) => (
            <Link key={f.id} href={`/f/${f.id}`} className="rounded-full bg-[#F7F6F3] px-4 py-1.5 text-sm font-medium text-[#1A1A1A] hover:bg-slate-200">
              📄 {f.title}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}