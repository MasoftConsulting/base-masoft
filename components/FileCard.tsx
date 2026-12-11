import Link from 'next/link';
import type { KbEntry } from '@/lib/types';
import { ConfidentielBadge, KindBadge, Tag } from './ui';

export default function FileCard({ entry, matchedTags = [], snippet }: {
  entry: KbEntry; matchedTags?: string[]; snippet?: string;
}) {
  const text = snippet ?? entry.description;
  return (
    <Link
      href={`/f/${entry.id}`}
      className="group flex items-start gap-4 rounded-2xl px-3 py-3.5 transition hover:bg-sand"
    >
      <KindBadge kind={entry.kind} className="mt-0.5 w-16 justify-center" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate font-medium text-ink group-hover:text-brand-700">{entry.title}</span>
          {entry.confidentiel && <ConfidentielBadge />}
          <span className="hidden shrink-0 text-xs text-slate-400 sm:inline">{entry.folder}</span>
        </div>
        {text && <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-slate-500">{text}</p>}
        {matchedTags.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {matchedTags.map((t) => <Tag key={t} active>{t}</Tag>)}
          </div>
        )}
      </div>
      <span className="mt-0.5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" aria-hidden>→</span>
    </Link>
  );
}
