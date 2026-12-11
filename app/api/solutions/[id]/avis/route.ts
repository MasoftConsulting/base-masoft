import { z } from 'zod';
import { requireUser } from '@/lib/supabase/server';
import { handler, bad } from '@/lib/api';

const Body = z.object({ utile: z.boolean() });

/** « Cette solution vous a-t-elle aidé ? » : un avis par personne, modifiable. Ouvert aux membres. */
export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const { error } = await supabase
    .from('retours_solutions')
    .upsert({ solution_id: id, user_id: user.id, utile: parsed.data.utile, cree_le: new Date().toISOString() }, { onConflict: 'solution_id,user_id' });
  if (error) return bad('Avis impossible à enregistrer', 403);
  return Response.json({ ok: true });
});
