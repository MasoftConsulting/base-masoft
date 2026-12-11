import { z } from 'zod';
import { handler, bad } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { noter } from '@/lib/journal';

type Ctx = { params: Promise<{ id: string }> };

const Acces = z.object({
  dossiers: z.array(z.string().trim().min(1)).max(500),
  documents: z.array(z.string().uuid()).max(5000),
  solutions: z.array(z.string().uuid()).max(5000),
});

type Ligne = { id: string; dossier: string | null; document_id: string | null; solution_id: string | null };
const cle = (l: Pick<Ligne, 'dossier' | 'document_id' | 'solution_id'>) =>
  l.dossier != null ? `d:${l.dossier}` : l.document_id ? `f:${l.document_id}` : `s:${l.solution_id}`;

/** Remplace ce qu'un membre peut lire : dossiers, documents et solutions. */
export const PUT = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { profil } = await requireAdmin();
  const parsed = Acces.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const { dossiers, documents, solutions } = parsed.data;

  const admin = createAdminClient();
  const { data: cible } = await admin.from('profils').select('role').eq('user_id', id).maybeSingle();
  if (!cible) return bad('Utilisateur introuvable', 404);

  const voulu = new Map<string, Omit<Ligne, 'id'>>();
  for (const dossier of new Set(dossiers)) voulu.set(`d:${dossier}`, { dossier, document_id: null, solution_id: null });
  for (const d of new Set(documents)) voulu.set(`f:${d}`, { dossier: null, document_id: d, solution_id: null });
  for (const s of new Set(solutions)) voulu.set(`s:${s}`, { dossier: null, document_id: null, solution_id: s });

  const { data: actuel, error: e1 } = await admin.from('acces').select('id, dossier, document_id, solution_id').eq('user_id', id);
  if (e1) throw new Error(e1.message);

  // On ne touche qu'à la différence : retirer ce qui n'est plus coché, ajouter le reste.
  const aRetirer = (actuel ?? []).filter((l) => !voulu.has(cle(l))).map((l) => l.id);
  const existants = new Set((actuel ?? []).map(cle));
  const aAjouter = [...voulu].filter(([k]) => !existants.has(k)).map(([, l]) => ({ ...l, user_id: id, created_by: profil.userId }));

  if (aAjouter.length) {
    const { error } = await admin.from('acces').insert(aAjouter);
    if (error) return bad(`Enregistrement impossible : ${error.message}`, 500);
  }
  if (aRetirer.length) {
    const { error } = await admin.from('acces').delete().in('id', aRetirer);
    if (error) return bad(`Enregistrement impossible : ${error.message}`, 500);
  }
  if (aAjouter.length || aRetirer.length) {
    const { data: p } = await admin.from('profils').select('nom, email').eq('user_id', id).maybeSingle();
    await noter(profil.userId, 'acces', { cibleId: id, libelle: p?.nom || p?.email || '' });
  }
  return Response.json({ ajoutes: aAjouter.length, retires: aRetirer.length });
});
