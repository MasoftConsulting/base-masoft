import Fuse from 'fuse.js';
import type { KbEntry, Solution } from './types';

export const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export interface SearchHit {
  entry: KbEntry;
  score: number;
  matchedTags: string[];
  snippet: string;
}

export interface DiagnosticHit {
  solution: Solution;
  score: number;
}

type Indexed = KbEntry & { _hay: string };

export function buildIndex(entries: KbEntry[]) {
  const indexable: Indexed[] = entries.map((e) => ({
    ...e,
    _hay: norm(`${e.title} ${e.description} ${e.content} ${e.tags.join(' ')} ${e.folder} ${e.filename}`),
  }));
  const fuse = new Fuse(indexable, {
    keys: [
      { name: 'title', weight: 0.35 },
      { name: 'description', weight: 0.2 },
      { name: 'content', weight: 0.25 },
      { name: 'tags', weight: 0.1 },
      { name: 'folder', weight: 0.05 },
      { name: 'filename', weight: 0.05 },
    ],
    threshold: 0.38,
    ignoreLocation: true,
    ignoreDiacritics: true,
    includeScore: true,
  });
  return { indexable, fuse };
}

/** Extrait ~160 caractères autour du premier mot trouvé dans le contenu. */
const clean = (s: string) => s.replace(/[\uE000-\uF8FF\uFFFD]/g, ' ').replace(/\s+/g, ' ');

function makeSnippet(e: KbEntry, tokens: string[]): string {
  const text = e.description || clean(e.content);
  if (!text) return '';
  if (tokens.length && e.content) {
    const hay = norm(e.content);
    const pos = Math.min(...tokens.map((t) => hay.indexOf(t)).filter((p) => p >= 0));
    if (Number.isFinite(pos)) {
      const start = Math.max(0, pos - 60);
      return (start > 0 ? '…' : '') + clean(e.content.slice(start, start + 160)).trim() + '…';
    }
  }
  return text.length > 160 ? text.slice(0, 160).trim() + '…' : text;
}

export function searchFiles(
  q: string,
  ctx: ReturnType<typeof buildIndex>,
  filters: { folder?: string; kind?: string } = {},
): SearchHit[] {
  const query = norm(q);
  const keep = (e: KbEntry) =>
    (!filters.folder || e.folder === filters.folder) && (!filters.kind || e.kind === filters.kind);

  if (!query) {
    return ctx.indexable.filter(keep).map((e) => ({ entry: e, score: 0, matchedTags: [], snippet: makeSnippet(e, []) }));
  }

  const tokens = query.split(/\s+/).filter(Boolean);
  const hits = new Map<string, { entry: Indexed; score: number }>();

  for (const r of ctx.fuse.search(query, { limit: 80 })) {
    if (keep(r.item)) hits.set(r.item.id, { entry: r.item, score: r.score ?? 1 });
  }
  // Boost : tous les mots présents tels quels
  for (const e of ctx.indexable) {
    if (keep(e) && tokens.every((t) => e._hay.includes(t))) {
      const prev = hits.get(e.id);
      hits.set(e.id, { entry: e, score: Math.min(prev?.score ?? 1, 0.05) });
    }
  }

  return [...hits.values()]
    .map(({ entry, score }) => ({
      entry,
      score,
      matchedTags: entry.tags.filter((t) => tokens.some((tok) => norm(t).includes(tok))),
      snippet: makeSnippet(entry, tokens),
    }))
    .sort((a, b) => a.score - b.score || b.matchedTags.length - a.matchedTags.length);
}

export function diagnose(q: string, solutions: Solution[]): DiagnosticHit[] {
  const query = norm(q);
  if (!query) return [];
  const tokens = query.split(/\s+/).filter((t) => t.length > 2);

  return solutions
    .map((s) => {
      const hay = norm(`${s.symptom} ${s.keywords.join(' ')} ${s.category} ${s.steps.join(' ')}`);
      let score = 0;
      for (const t of tokens) {
        if (hay.includes(t)) score += 2;
        else if (s.keywords.some((k) => norm(k).startsWith(t.slice(0, 4)))) score += 1;
      }
      // Petit bonus aux solutions de l'équipe, seulement si au moins un mot correspond
      if (score > 0 && s.source === 'user') score += 0.5;
      return { solution: s, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}
