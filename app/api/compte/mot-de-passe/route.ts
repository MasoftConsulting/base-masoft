import { z } from 'zod';
import { handler, bad } from '@/lib/api';
import { requireUser } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const Body = z.object({ password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères.') });

/** L'utilisateur connecté change son mot de passe ; l'obligation de le changer est alors levée. */
export const POST = handler(async (req: Request) => {
  const { supabase, user } = await requireUser();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.issues[0].message);

  // Par la session de l'utilisateur : Supabase refuse un mot de passe identique à l'actuel.
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return bad(
      /different from the old/i.test(error.message)
        ? 'Le nouveau mot de passe doit être différent de l’ancien.'
        : error.message,
    );
  }

  if (user.app_metadata?.changer_mot_de_passe) {
    const { error: e } = await createAdminClient().auth.admin.updateUserById(user.id, {
      app_metadata: { changer_mot_de_passe: false },
    });
    if (e) throw new Error(e.message);
  }
  return Response.json({ ok: true });
});
