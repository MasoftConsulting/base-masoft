import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';

import type { KbEntry, FileKind } from '../lib/types';

const XLSX_FILE = path.resolve(process.cwd(), process.env.KB_SOURCE ?? 'index base de connaissance.xlsx');
const OVERRIDES = path.join('data', 'overrides.json');
const OUT = path.join('data', 'kb.json');
const ROOT_MARKER = 'Michel AMADOS - Base de connaissance';
const KB_ROOT = process.env.KB_ROOT ?? 'C:\\Users\\BOSS\\MASOFT\\Michel AMADOS - Base de connaissance';

const KIND_BY_EXT: Record<string, FileKind> = {
  pdf: 'pdf', docx: 'docx', doc: 'docx', xlsx: 'xlsx', xls: 'xlsx',
  html: 'html', htm: 'html', png: 'png', jpg: 'jpg', jpeg: 'jpg',
  mp4: 'mp4', zip: 'zip',
};

const TAG_RULES: Array<[RegExp, string]> = [
  [/guide/i, 'guide'], [/proc[eé]dure/i, 'procédure'], [/maintenance/i, 'maintenance'],
  [/consommable/i, 'consommable'], [/scan\s*to\s*mail/i, 'scan-to-mail'], [/\bscan\b/i, 'scan'],
  [/certificat/i, 'certificat'], [/oauth/i, 'oauth2'], [/cr5|bcr5/i, 'cr5'], [/cloud/i, 'cloud'],
  [/prospection/i, 'prospection'], [/catalogue|plaquette|rollup/i, 'commercial'], [/admin/i, 'admin'],
  [/commercial/i, 'commercial'], [/utilisateur|user/i, 'utilisateur'], [/technicien/i, 'technicien'],
  [/papier|format/i, 'papier'], [/relogg|connexion|login/i, 'connexion'], [/manuel/i, 'manuel'],
  [/documentation/i, 'documentation'], [/masoft|masc/i, 'masc'], [/sharp/i, 'sharp'], [/ja2|compte/i, 'comptes'],
];

function cleanTitle(filename: string, _folder: string): string {
  let t = filename.replace(/\.[^.]+$/, '').replace(/\(\d+\)/g, '');
  t = t.replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  return t;
}

function inferTags(filename: string, folder: string): string[] {
  const hay = `${filename} ${folder}`;
  const tags = new Set<string>();
  for (const [re, tag] of TAG_RULES) if (re.test(hay)) tags.add(tag);
  tags.add(folder.toLowerCase().replace(/\s+/g, '-'));
  return [...tags];
}

function shortId(rel: string): string {
  return crypto.createHash('sha1').update(rel.toLowerCase()).digest('hex').slice(0, 10);
}

// 🔥 NOUVELLE FONCTION D'EXTRACTION AVEC UNPDF
async function extractContent(absPath: string, ext: string): Promise<string> {
  try {
    if (!fs.existsSync(absPath)) return '';
    
    if (ext === 'pdf') {
      const buffer = fs.readFileSync(absPath);
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const { text } = await extractText(pdf, { mergePages: true });
      return text.replace(/\s+/g, ' ').trim().slice(0, 15000);
    }
    
    if (ext === 'docx' || ext === 'doc') {
      const result = await mammoth.extractRawText({ path: absPath });
      return result.value.replace(/\s+/g, ' ').trim().slice(0, 15000);
    }
  } catch (e: any) {
    console.warn(`⚠️ Impossible de lire le contenu de ${absPath} (${e.message})`);
  }
  return '';
}

async function main() {
  const overrides: Record<string, Partial<KbEntry>> = fs.existsSync(OVERRIDES)
    ? JSON.parse(fs.readFileSync(OVERRIDES, 'utf8')) : {};

  const entries: KbEntry[] = [];
  const seen = new Set<string>();

  // --- 1) Excel ---
  if (fs.existsSync(XLSX_FILE)) {
    const wb = XLSX.readFile(XLSX_FILE);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, defval: '' });

    for (const row of rows.slice(1)) {
      const [name, dateCreated, folderPath] = row;
      if (!name || !folderPath) continue;

      const idx = folderPath.indexOf(ROOT_MARKER);
      const relFolder = idx >= 0 ? folderPath.slice(idx + ROOT_MARKER.length).replace(/^[\\/]+|[\\/]+$/g, '') : '';
      const folder = relFolder || 'Racine';
      const isFolderRow = !/\.[a-z0-9]{2,5}$/i.test(name);
      const ext = isFolderRow ? '' : (name.split('.').pop() ?? '').toLowerCase();
      const relativePath = `${folder}/${name}`;
      const id = shortId(relativePath);
      if (seen.has(id)) continue;
      seen.add(id);

      const ov = overrides[relativePath] ?? {};
      
      let content = '';
      if (!isFolderRow && ['pdf', 'docx', 'doc'].includes(ext)) {
        const absPath = path.join(KB_ROOT, relativePath.replace(/\//g, '\\'));
        content = await extractContent(absPath, ext);
        console.log(`📄 Lecture de : ${name} ${content ? '✅' : '❌'}`);
      }

      entries.push({
        id, name, filename: name, title: ov.title ?? cleanTitle(name, folder), ext,
        kind: isFolderRow ? 'folder' : (KIND_BY_EXT[ext] ?? 'unknown'), folder, relativePath,
        createdAt: dateCreated, description: ov.description ?? '', tags: ov.tags ?? inferTags(name, folder),
        content: content || ov.description || '',
      });
    }
  }

  // --- 2) Fichiers custom uploadés ---
  const CUSTOM = path.join('data', 'custom');
  if (fs.existsSync(CUSTOM)) {
    for (const f of fs.readdirSync(CUSTOM)) {
      const abs = path.join(CUSTOM, f);
      if (!fs.statSync(abs).isFile()) continue;
      const ext = f.split('.').pop()!.toLowerCase();
      const relativePath = `custom/${f}`;
      const id = shortId(relativePath);
      if (seen.has(id)) continue;
      seen.add(id);
      const ov = overrides[relativePath] ?? {};
      const cleanName = f.replace(/^[a-f0-9]{12}-/, '');
      
      let content = '';
      if (['pdf', 'docx', 'doc'].includes(ext)) {
        content = await extractContent(abs, ext);
      }

      entries.push({
        id, name: f, filename: f, title: ov.title ?? cleanTitle(cleanName, 'Fichiers ajoutés'), ext,
        kind: KIND_BY_EXT[ext] ?? 'unknown', folder: 'Fichiers ajoutés', relativePath,
        createdAt: new Date().toISOString(), description: ov.description ?? '', 
        tags: ov.tags ?? inferTags(cleanName, 'Fichiers ajoutés'),
        content: content || ov.description || '',
      });
    }
  }

  fs.mkdirSync('data', { recursive: true });
  const data = { generatedAt: new Date().toISOString(), root: ROOT_MARKER, entries: entries.sort((a, b) => a.folder.localeCompare(b.folder) || a.title.localeCompare(b.title)) };
  fs.writeFileSync(OUT, JSON.stringify(data, null, 2));
  console.log(`\n✅ ${entries.length} entrées indexées → ${OUT}`);
}

main();