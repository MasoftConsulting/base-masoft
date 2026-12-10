import { z } from 'zod';
import Anthropic from '@anthropic-ai/sdk';
import { requireUser } from '@/lib/supabase/server';
import { BUCKET } from '@/lib/supabase/config';
import { handler, bad } from '@/lib/api';
import { extOf } from '@/lib/extract';
import { DescriptionImpossible, proposerDescription } from '@/lib/describe';

export const runtime = 'nodejs';
export const maxDuration = 120;

const Body = z.object({
  storagePath: z.string().regex(/^uploads\//, 'Chemin de stockage invalide'),
  filename: z.string().min(1),
  folder: z.string().trim().optional(),
});

/** Lit un fichier déjà envoyé dans Storage et propose une description (Claude). */
export const POST = handler(async (req: Request) => {
  const { supabase } = await requireUser();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const b = parsed.data;

  const { data: blob, error } = await supabase.storage.from(BUCKET).download(b.storagePath);
  if (error || !blob) return bad('Fichier introuvable dans le stockage', 404);

  try {
    const description = await proposerDescription(Buffer.from(await blob.arrayBuffer()), {
      filename: b.filename,
      ext: extOf(b.filename),
      folder: b.folder,
    });
    return Response.json({ description });
  } catch (e) {
    if (e instanceof DescriptionImpossible) return bad(e.message, 422);
    if (e instanceof Anthropic.RateLimitError) return bad('Service IA saturé, réessayez dans un instant.', 503);
    if (e instanceof Anthropic.AuthenticationError) return bad('Clé ANTHROPIC_API_KEY invalide.', 500);
    if (e instanceof Anthropic.APIError) return bad(`Service IA indisponible (${e.status ?? 'réseau'}).`, 502);
    throw e;
  }
});
