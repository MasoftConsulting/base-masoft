import Fuse from 'fuse.js';
import type { KbEntry, Solution } from './types';

const norm = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export interface SearchHit {
  entry: KbEntry;
  score: number;
  matchedTags: string[];
}

export interface DiagnosticHit {
  solution: Solution;
  score: number;
}

export function buildIndex(entries: KbEntry[]) {
  const indexable = entries.map((e) => ({
    ...e,
    _hay: norm(`${e.title} ${e.description} ${e.content || ''} ${e.tags.join(' ')} ${e.folder} ${e.name}`),
  }));
  return { indexable };
}

export function searchFiles(
  q: string,
  ctx: ReturnType<typeof buildIndex>,
  filters: { folder?: string; kind?: string } = {},
): SearchHit[] {
  const query = norm(q);
  const base = ctx.indexable.filter(
    (e) =>
      (!filters.folder || e.folder === filters.folder) &&
      (!filters.kind || e.kind === filters.kind),
  );

  if (!query) {
    return base.map((e) => ({ entry: e, score: 0, matchedTags: [] }));
  }

  const tokens = query.split(/\s+/).filter(Boolean);
  
  // Initialisation de Fuse.js avec la prise en compte du CONTENU (content)
  const fuse = new Fuse(base, {
    keys: [
      { name: 'title', weight: 0.35 },
      { name: 'description', weight: 0.2 },
      { name: 'content', weight: 0.25 }, // 👈 La recherche dans le texte du PDF/Word
      { name: 'tags', weight: 0.1 },
      { name: 'folder', weight: 0.1 },
      { name: 'name', weight: 0.05 },
    ],
    threshold: 0.38,
    ignoreLocation: true,
    ignoreDiacritics: true,
    includeScore: true,
  });

  const hits = new Map<string, { entry: KbEntry; score: number }>();
  
  // Recherche floue classique
  for (const r of fuse.search(query, { limit: 60 })) {
    hits.set(r.item.id, { entry: r.item, score: r.score ?? 1 });
  }
  
  // Boost pour les correspondances exactes
  for (const e of base) {
    if (tokens.every((t) => (e as any)._hay.includes(t))) {
      const prev = hits.get(e.id);
      hits.set(e.id, { entry: e, score: Math.min(prev?.score ?? 1, 0.05) });
    }
  }

  return [...hits.values()]
    .map(({ entry, score }) => ({
      entry,
      score,
      matchedTags: entry.tags.filter((t) => tokens.some((tok) => norm(t).includes(tok))),
    }))
    .sort((a, b) => a.score - b.score || b.matchedTags.length - a.matchedTags.length);
}

export function diagnose(q: string, solutions: Solution[]): DiagnosticHit[] {
  const query = norm(q);
  if (!query) return [];
  const tokens = query.split(/\s+/).filter((t) => t.length > 2);

  return solutions
    .map((s) => {
      const hay = norm(`${s.symptom} ${s.keywords.join(' ')} ${s.category ?? ''}`);
      let score = 0;
      for (const t of tokens) {
        if (hay.includes(t)) score += 2;
        else if (s.keywords.some((k) => norm(k).startsWith(t.slice(0, 4)))) score += 1;
      }
      if (s.source === 'user') score += 0.5;
      return { solution: s, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}