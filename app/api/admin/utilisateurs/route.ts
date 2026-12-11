import { z } from 'zod';
import { handler, bad } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { noter } from '@/lib/journal';
import { motDePasseParDefaut } from '@/lib/mot-de-passe';
import { createAdminClient } from '@/lib/supabase/admin';
import { adresseSite, emailIdentifiants, envoyerEmail } from '@/lib/email';

const Body = z.object({
  email: z.string().trim().toLowerCase().email('Adresse email invalide'),
  prenom: z.string().trim().min(1, 'Le prénom est obligatoire'),
  nom: z.string().trim().min(1, 'Le nom est obligatoire'),
  role: z.enum(['admin', 'membre']).default('membre'),
  envoyer: z.boolean().default(true),
});

/** Crée un compte avec le mot de passe par défaut « prénom.nom », renvoyé une seule fois. */
export const POST = handler(async (req: Request) => {
  const { profil: moi } = await requireAdmin();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const { email, prenom, role } = parsed.data;
  const nom = `${prenom} ${parsed.data.nom}`;

  const admin = createAdminClient();
  const password = motDePasseParDefaut(prenom, parsed.data.nom);
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { nom },
    app_metadata: { changer_mot_de_passe: true }, // à changer à la première connexion
  });
  if (error) {
    const msg = /already been registered|already exists/i.test(error.message)
      ? 'Un compte existe déjà avec cet email.'
      : /password/i.test(error.message)
        ? `Le mot de passe par défaut « ${password} » est refusé par Supabase (${error.message}).`
        : error.message;
    return bad(msg, 400);
  }

  // Le profil est créé par le trigger ; on complète nom et rôle.
  await admin.from('profils').upsert({ user_id: data.user.id, email, nom, role }, { onConflict: 'user_id' });
  await noter(moi.userId, 'compte_cree', { cibleId: data.user.id, libelle: `${nom} (${email})` });
  // Identifiants envoyés par e-mail ; en cas d'échec, l'admin les transmet à la main
  let envoi: { envoye: boolean; erreur?: string } = { envoye: false };
  if (parsed.data.envoyer) {
    const m = emailIdentifiants({ nom, email, motDePasse: password, site: adresseSite(req) });
    envoi = await envoyerEmail(email, m.sujet, m.html, m.texte);
  }
  return Response.json({ id: data.user.id, email, password, emailEnvoye: envoi.envoye, emailErreur: envoi.erreur ?? null }, { status: 201 });
});
