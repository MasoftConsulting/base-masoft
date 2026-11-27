import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import type { KbData, Solution } from './types';

function readJson<T>(rel: string, fallback: T): T {
  const p = path.join(process.cwd(), rel);
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, 'utf8')) as T;
}

export function loadKb(): KbData {
  return readJson<KbData>('data/kb.json', {
    generatedAt: new Date().toISOString(),
    root: '',
    entries: [],
  });
}

export function loadSolutions(): Solution[] {
  const base = readJson<Solution[]>('data/solutions.base.json', []).map((s) => ({
    ...s,
    source: 'seed' as const,
  }));
  const user = readJson<Solution[]>('data/articles.json', []).map((s) => ({
    ...s,
    source: 'user' as const,
  }));
  return [...user, ...base]; // articles utilisateur en tête
}

export function getEntry(id: string) {
  return loadKb().entries.find((e) => e.id === id) ?? null;
}