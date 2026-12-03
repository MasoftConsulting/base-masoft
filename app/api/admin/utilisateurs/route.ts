import { z } from 'zod';
import { handler, bad } from '@/lib/api';
import { motDePasseTemporaire, requireAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

const Body = z.object({
  email: z.string().trim().toLowerCase().email('Adresse email invalide'),
  nom: z.string().trim().default(''),
  role: z.enum(['admin', 'membre']).default('membre'),
});

/** Crée un compte avec un mot de passe temporaire, renvoyé une seule fois. */
export const POST = handler(async (req: Request) => {
  await requireAdmin();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const { email, nom, role } = parsed.data;

  const admin = createAdminClient();
  const password = motDePasseTemporaire();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { nom },
  });
  if (error) {
    const msg = /already been registered|already exists/i.test(error.message)
      ? 'Un compte existe déjà avec cet email.'
      : error.message;
    return bad(msg, 400);
  }

  // Le profil est créé par le trigger ; on complète nom et rôle.
  await admin.from('profils').upsert({ user_id: data.user.id, email, nom, role }, { onConflict: 'user_id' });
  return Response.json({ id: data.user.id, email, password }, { status: 201 });
});
