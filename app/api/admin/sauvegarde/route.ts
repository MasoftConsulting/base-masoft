import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { handler, bad } from '@/lib/api';
import { createAdminClient } from '@/lib/supabase/admin';
import { BUCKET } from '@/lib/supabase/config';
import { noter } from '@/lib/journal';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const TABLES = [
  'categories', 'documents', 'document_versions', 'solutions', 'solution_documents',
  'profils', 'groupes', 'groupe_membres', 'acces', 'retours_solutions', 'recherches', 'sauvegardes', 'favoris',
] as const;

// Le journal grossit chaque jour : il est téléchargé par tranches (?journal=<début>)
const TRANCHE_JOURNAL = 2000;

/** Toutes les données de la base + un lien de téléchargement (1 h) pour chaque fichier. */
export const GET = handler(async (req: Request) => {
  await requireAdmin();
  const db = createAdminClient();

  const debut = new URL(req.url).searchParams.get('journal');
  if (debut !== null) {
    const from = Math.max(0, Number(debut) || 0);
    const { data, error } = await db.from('journal').select('*').order('id').range(from, from + TRANCHE_JOURNAL - 1);
    if (error) throw new Error(`journal : ${error.message}`);
    return Response.json({ lignes: data ?? [], suite: (data?.length ?? 0) === TRANCHE_JOURNAL ? from + TRANCHE_JOURNAL : null });
  }

  const tables: Record<string, unknown[]> = {};
  for (const t of TABLES) {
    const lignes: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from(t).select('*').range(from, from + 999);
      if (error) throw new Error(`${t} : ${error.message}`);
      lignes.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    tables[t] = lignes;
  }

  type Doc = { id: string; titre: string; dossier: string; nom_fichier: string; storage_path: string; taille: number | null; supprime_le: string | null };
  type Ver = { document_id: string; numero: number; nom_fichier: string; storage_path: string; taille: number | null };
  const docs = tables.documents as Doc[];
  const versions = tables.document_versions as Ver[];
  const parId = new Map(docs.map((d) => [d.id, d]));

  const fichiers = [
    ...docs.map((d) => ({ chemin: d.storage_path, dossier: d.dossier, nom: d.nom_fichier, titre: d.titre, taille: d.taille, corbeille: !!d.supprime_le, version: null as number | null })),
    ...versions.map((v) => {
      const d = parId.get(v.document_id);
      return { chemin: v.storage_path, dossier: d?.dossier ?? 'Sans dossier', nom: v.nom_fichier, titre: d?.titre ?? '', taille: v.taille, corbeille: !!d?.supprime_le, version: v.numero };
    }),
  ];

  const chemins = [...new Set(fichiers.map((f) => f.chemin))];
  const urls = new Map<string, string>();
  for (let i = 0; i < chemins.length; i += 100) {
    const { data, error } = await db.storage.from(BUCKET).createSignedUrls(chemins.slice(i, i + 100), 3600);
    if (error) throw new Error(`Liens des fichiers : ${error.message}`);
    for (const u of data ?? []) if (u.path && u.signedUrl) urls.set(u.path, u.signedUrl);
  }

  return Response.json({
    genereLe: new Date().toISOString(),
    tables,
    fichiers: fichiers.map((f) => ({ ...f, url: urls.get(f.chemin) ?? null })),
  });
});

const Fin = z.object({ nbFichiers: z.number().int().min(0), taille: z.number().min(0) });

/** Enregistre la date de la sauvegarde téléchargée (pour le rappel). */
export const POST = handler(async (req: Request) => {
  const { supabase, profil } = await requireAdmin();
  const parsed = Fin.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const { error } = await supabase.from('sauvegardes').insert({
    user_id: profil.userId,
    nb_fichiers: parsed.data.nbFichiers,
    taille: Math.round(parsed.data.taille),
  });
  if (error) return bad(error.message, 500);
  await noter(profil.userId, 'sauvegarde', { libelle: `${parsed.data.nbFichiers} fichiers` });
  return Response.json({ ok: true });
});
