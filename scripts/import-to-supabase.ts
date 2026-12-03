/**
 * Import initial (et ré-import idempotent) de l'ancienne base locale vers Supabase :
 *  - fichiers listés dans « index base de connaissance.xlsx » (lus depuis KB_ROOT)
 *  - fichiers uploadés dans data/custom/
 *  - corrections de data/overrides.json
 *  - solutions de data/solutions.base.json et data/articles.json
 *
 * Usage : npm run db:import
 * Nécessite dans .env.local : KB_ROOT, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from 'dotenv';
import * as XLSX from 'xlsx';
import { createClient } from '@supabase/supabase-js';
import { cleanTitle, extOf, extractContent, inferTags, kindFromExt, safeKey } from '../lib/extract';
import { mimeFromExt } from '../lib/mime';

config({ path: '.env.local' });

const SCHEMA = 'basedeconnaissance';
const BUCKET = 'basedeconnaissance';
const ROOT_MARKER = 'Michel AMADOS - Base de connaissance';
const XLSX_FILE = path.resolve(process.env.KB_SOURCE ?? 'index base de connaissance.xlsx');
const KB_ROOT = process.env.KB_ROOT;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('❌ NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis dans .env.local');
  process.exit(1);
}
const supabase = createClient(url, key, { db: { schema: SCHEMA }, auth: { persistSession: false } });

const readJson = <T>(p: string, fb: T): T => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fb);
const shortId = (s: string) => crypto.createHash('sha1').update(s.toLowerCase()).digest('hex').slice(0, 10);

interface Source {
  cheminOrigine: string; // clé historique (« Guide/xxx.pdf » ou « custom/xxx.docx »)
  abs: string;
  filename: string;      // nom affiché
  dossier: string;
  dateFichier?: string;
  description?: string;
  source: 'import' | 'upload';
}

function collectSources(): Source[] {
  const out: Source[] = [];

  if (fs.existsSync(XLSX_FILE)) {
    if (!KB_ROOT) throw new Error('KB_ROOT manquant dans .env.local');
    const wb = XLSX.readFile(XLSX_FILE);
    const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
    for (const row of rows.slice(1)) {
      const [name, dateCreated, folderPath, , description] = row;
      if (!name || !folderPath || !/\.[a-z0-9]{2,5}$/i.test(name)) continue; // ignore les lignes « dossier »
      const idx = folderPath.indexOf(ROOT_MARKER);
      const rel = idx >= 0 ? folderPath.slice(idx + ROOT_MARKER.length).replace(/^[\\/]+|[\\/]+$/g, '') : '';
      const dossier = (rel || 'Racine').replace(/\\/g, '/');
      const date = dateCreated ? new Date(dateCreated) : null;
      out.push({
        cheminOrigine: `${dossier}/${name}`,
        abs: path.join(KB_ROOT, dossier, name),
        filename: name,
        dossier,
        dateFichier: date && !isNaN(+date) ? date.toISOString() : undefined,
        description: description?.trim() || undefined,
        source: 'import',
      });
    }
  }

  const CUSTOM = path.join('data', 'custom');
  if (fs.existsSync(CUSTOM)) {
    for (const f of fs.readdirSync(CUSTOM)) {
      const abs = path.join(CUSTOM, f);
      if (!fs.statSync(abs).isFile()) continue;
      out.push({
        cheminOrigine: `custom/${f}`,
        abs,
        filename: f.replace(/^[a-f0-9]{12}-/, ''),
        dossier: 'Fichiers ajoutés',
        source: 'upload',
      });
    }
  }
  return out;
}

async function importDocuments(): Promise<Map<string, string>> {
  const overrides = readJson<Record<string, any>>(path.join('data', 'overrides.json'), {});
  const ids = new Map<string, string>(); // cheminOrigine -> uuid
  const echecs: string[] = [];

  for (const s of collectSources()) {
    if (!fs.existsSync(s.abs)) {
      echecs.push(`${s.cheminOrigine} (introuvable sur le disque)`);
      continue;
    }
    const ext = extOf(s.filename);
    const storagePath = `${safeKey(s.dossier)}/${shortId(s.cheminOrigine)}-${safeKey(s.filename)}`;
    const size = fs.statSync(s.abs).size;
    const buf = fs.readFileSync(s.abs);

    // Envoi du fichier (sauté s'il existe déjà avec la même taille)
    const { data: existing } = await supabase.storage.from(BUCKET).info(storagePath).catch(() => ({ data: null }) as any);
    if (!existing || existing.size !== size) {
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, buf, { contentType: mimeFromExt(ext), upsert: true });
      if (error) {
        echecs.push(`${s.cheminOrigine} (${(size / 1e6).toFixed(0)} Mo) : ${error.message}`);
        continue;
      }
    }

    const ov = overrides[s.cheminOrigine] ?? {};
    const contenu = await extractContent(buf, ext);
    const row = {
      titre: ov.title ?? cleanTitle(s.filename),
      nom_fichier: s.filename,
      extension: ext,
      type: kindFromExt(ext),
      dossier: s.dossier,
      chemin_origine: s.cheminOrigine,
      storage_path: storagePath,
      taille: size,
      mime_type: mimeFromExt(ext),
      description: ov.description ?? s.description ?? '',
      tags: ov.tags ?? inferTags(s.filename, s.dossier),
      contenu,
      source: s.source,
      date_fichier: s.dateFichier ?? null,
    };
    const { data, error } = await supabase
      .from('documents')
      .upsert(row, { onConflict: 'chemin_origine' })
      .select('id')
      .single();
    if (error) {
      echecs.push(`${s.cheminOrigine} : ${error.message}`);
      continue;
    }
    ids.set(s.cheminOrigine, data.id);
    console.log(`📄 ${s.cheminOrigine} ${contenu ? '(texte extrait)' : ''}`);
  }

  if (echecs.length) {
    console.warn(`\n⚠️  ${echecs.length} document(s) non importé(s) :`);
    echecs.forEach((e) => console.warn('   - ' + e));
  }
  return ids;
}

async function importSolutions(docIds: Map<string, string>) {
  const seed = readJson<any[]>(path.join('data', 'solutions.base.json'), []).map((s) => ({ ...s, source: 'seed' }));
  const user = readJson<any[]>(path.join('data', 'articles.json'), []).map((s) => ({ ...s, source: 'user' }));

  for (const s of [...seed, ...user]) {
    const categorie = s.category || 'Divers';
    await supabase.from('categories').upsert({ nom: categorie }, { onConflict: 'nom', ignoreDuplicates: true });

    const { data, error } = await supabase
      .from('solutions')
      .upsert(
        {
          code: s.id,
          symptome: s.symptom,
          categorie,
          mots_cles: s.keywords ?? [],
          etapes: s.steps ?? [],
          source: s.source,
        },
        { onConflict: 'code' },
      )
      .select('id')
      .single();
    if (error) {
      console.warn(`⚠️  Solution « ${s.symptom} » : ${error.message}`);
      continue;
    }

    await supabase.from('solution_documents').delete().eq('solution_id', data.id);
    const liens = (s.files ?? [])
      .map((f: string, i: number) => ({ solution_id: data.id, document_id: docIds.get(f), ordre: i }))
      .filter((l: any) => l.document_id);
    if (liens.length) await supabase.from('solution_documents').insert(liens);
    const manquants = (s.files ?? []).filter((f: string) => !docIds.has(f));
    if (manquants.length) console.warn(`⚠️  « ${s.symptom} » : fichiers liés introuvables : ${manquants.join(', ')}`);
    console.log(`🩺 ${s.symptom}`);
  }
}

async function main() {
  console.log('— Documents —');
  const docIds = await importDocuments();
  console.log('\n— Solutions —');
  await importSolutions(docIds);
  console.log(`\n✅ Import terminé : ${docIds.size} documents.`);
}

main().catch((e) => {
  console.error('❌', e.message ?? e);
  process.exit(1);
});
