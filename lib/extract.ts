import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';
import type { FileKind } from './types';

export const MAX_CONTENU = 15000;

const KIND_BY_EXT: Record<string, FileKind> = {
  pdf: 'pdf', docx: 'docx', doc: 'docx', xlsx: 'xlsx', xls: 'xlsx',
  html: 'html', htm: 'html', png: 'png', jpg: 'jpg', jpeg: 'jpg',
  mp4: 'mp4', zip: 'zip', txt: 'txt', md: 'txt', csv: 'txt',
};

export const kindFromExt = (ext: string): FileKind => KIND_BY_EXT[ext.toLowerCase()] ?? 'unknown';

export const extOf = (filename: string) =>
  (/\.([a-z0-9]{1,5})$/i.exec(filename)?.[1] ?? '').toLowerCase();

// Les puces de polices symboles (Wingdings…) sortent en caractères à usage privé : on les retire.
const squash = (s: string) =>
  s.replace(/[\uE000-\uF8FF\uFFFD]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_CONTENU);

/** Extrait le texte d'un PDF, DOCX ou fichier texte pour l'indexation. */
export async function extractContent(buf: Buffer, ext: string): Promise<string> {
  try {
    if (ext === 'pdf') {
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      const { text } = await extractText(pdf, { mergePages: true });
      return squash(text);
    }
    if (ext === 'docx') {
      const { value } = await mammoth.extractRawText({ buffer: buf });
      return squash(value);
    }
    if (['txt', 'md', 'csv'].includes(ext)) return squash(buf.toString('utf8'));
  } catch (e: any) {
    console.warn(`⚠️ Extraction impossible (${ext}) : ${e.message}`);
  }
  return '';
}

/** Nettoie un nom de fichier en titre lisible. */
export function cleanTitle(filename: string): string {
  let t = filename.replace(/\.[^.]+$/, '').replace(/\(\d+\)/g, '');
  t = t.replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  return t;
}

const TAG_RULES: Array<[RegExp, string]> = [
  [/guide/i, 'guide'], [/proc[eé]dure/i, 'procédure'], [/maintenance/i, 'maintenance'],
  [/consommable/i, 'consommable'], [/scan\s*to\s*mail/i, 'scan-to-mail'], [/\bscan\b/i, 'scan'],
  [/certificat/i, 'certificat'], [/oauth/i, 'oauth2'], [/cr5|bcr5/i, 'cr5'], [/cloud/i, 'cloud'],
  [/prospection/i, 'prospection'], [/catalogue|plaquette|rollup/i, 'commercial'], [/admin/i, 'admin'],
  [/commercial/i, 'commercial'], [/utilisateur|user/i, 'utilisateur'], [/technicien/i, 'technicien'],
  [/papier|format/i, 'papier'], [/relogg|connexion|login/i, 'connexion'], [/manuel/i, 'manuel'],
  [/documentation/i, 'documentation'], [/masoft|masc/i, 'masc'], [/sharp/i, 'sharp'], [/ja2|compte/i, 'comptes'],
];

export function inferTags(filename: string, folder: string): string[] {
  const hay = `${filename} ${folder}`;
  const tags = new Set<string>();
  for (const [re, tag] of TAG_RULES) if (re.test(hay)) tags.add(tag);
  tags.add(folder.toLowerCase().replace(/\s+/g, '-'));
  return [...tags];
}

export { safeKey } from './storage-key';
