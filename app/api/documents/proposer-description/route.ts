import { z } from 'zod';
import Anthropic from '@anthropic-ai/sdk';
import { requireUser } from '@/lib/supabase/server';
import { BUCKET } from '@/lib/supabase/config';
import { handler, bad } from '@/lib/api';
import { extOf } from '@/lib/extract';
import { DescriptionImpossible, proposerDescription } from '@/lib/describe';
import { BrouillonImpossible, brouillonDescription } from '@/lib/brouillon';

export const runtime = 'nodejs';
export const maxDuration = 120;

const Body = z.object({
  storagePath: z.string().regex(/^uploads\//, 'Chemin de stockage invalide'),
  filename: z.string().min(1),
  folder: z.string().trim().optional(),
});

/**
 * Lit un fichier déjà envoyé dans Storage et propose une description :
 * par l'IA (Claude) si ANTHROPIC_API_KEY est configurée, sinon un brouillon
 * assemblé à partir de la structure du document (gratuit).
 */
export const POST = handler(async (req: Request) => {
  const { supabase } = await requireUser();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const b = parsed.data;

  const { data: blob, error } = await supabase.storage.from(BUCKET).download(b.storagePath);
  if (error || !blob) return bad('Fichier introuvable dans le stockage', 404);
  const buf = Buffer.from(await blob.arrayBuffer());
  const meta = { filename: b.filename, ext: extOf(b.filename), folder: b.folder };

  if (process.env.ANTHROPIC_API_KEY) {
    try {
      return Response.json({ description: await proposerDescription(buf, meta), source: 'ia' });
    } catch (e) {
      // L'IA échoue (refus, service indisponible…) : on se rabat sur le brouillon.
      if (!(e instanceof DescriptionImpossible || e instanceof Anthropic.APIError)) throw e;
      console.warn(`Proposition IA impossible (${b.filename}) : ${(e as Error).message}`);
    }
  }

  try {
    return Response.json({ description: await brouillonDescription(buf, meta), source: 'brouillon' });
  } catch (e) {
    if (e instanceof BrouillonImpossible) return bad(e.message, 422);
    throw e;
  }
});
