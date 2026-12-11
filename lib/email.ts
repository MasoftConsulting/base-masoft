import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import { createAdminClient } from './supabase/admin';

/**
 * Envoi d'e-mails par SMTP (boîte mail de l'entreprise), avec nodemailer.
 * Variables : SMTP_HOST, SMTP_PORT (465 = SSL, 587 = STARTTLS), SMTP_USER, SMTP_PASSWORD,
 * et SMTP_FROM (ex. « Base de connaissance MASOFT <support@masoftconsulting.com> », par défaut SMTP_USER).
 * Sans SMTP_HOST / SMTP_USER / SMTP_PASSWORD, rien n'est envoyé : l'admin transmet alors
 * les identifiants à la main, comme avant.
 */
export function emailActif() {
  return !!process.env.SMTP_HOST && !!process.env.SMTP_USER && !!(process.env.SMTP_PASSWORD || process.env.SMTP_PASS);
}

export type ResultatEmail = { envoye: boolean; erreur?: string };

let transport: Transporter | null = null;
function smtp() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 465);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      pool: true,
      maxConnections: 3,
      auth: { user: process.env.SMTP_USER, pass: (process.env.SMTP_PASSWORD || process.env.SMTP_PASS) },
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 20_000,
    });
  }
  return transport;
}

export async function envoyerEmail(a: string, sujet: string, html: string, texte: string): Promise<ResultatEmail> {
  if (!emailActif()) return { envoye: false, erreur: 'l’envoi d’e-mails n’est pas configuré' };
  try {
    await smtp().sendMail({
      from: (process.env.SMTP_FROM || process.env.EMAIL_FROM) || `Base de connaissance MASOFT <${process.env.SMTP_USER}>`,
      to: a,
      subject: sujet,
      html,
      text: texte,
    });
    return { envoye: true };
  } catch (e) {
    console.error('[email] envoi impossible', e);
    return { envoye: false, erreur: (e as Error).message || 'serveur d’e-mails injoignable' };
  }
}

/** Adresse du site, pour les liens des e-mails. */
export function adresseSite(req: Request) {
  return (process.env.SITE_URL || new URL(req.url).origin).replace(/\/$/, '');
}

const echap = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function gabarit(titre: string, corps: string, bouton: { lien: string; texte: string }) {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f6f4ef;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px">
<tr><td style="padding:28px 32px 8px;font-size:12px;font-weight:bold;letter-spacing:1px;color:#64748b">MASOFT · BASE DE CONNAISSANCE</td></tr>
<tr><td style="padding:4px 32px 0;font-size:22px;font-weight:bold">${titre}</td></tr>
<tr><td style="padding:12px 32px 4px;font-size:15px;line-height:1.55">${corps}</td></tr>
<tr><td style="padding:16px 32px 32px"><a href="${bouton.lien}" style="display:inline-block;background:#0b6db5;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:999px">${bouton.texte}</a></td></tr>
</table>
<p style="font-size:12px;color:#94a3b8;margin-top:16px">E-mail automatique, merci de ne pas y répondre.</p>
</td></tr></table></body></html>`;
}

/** Identifiants d'un nouveau compte, ou d'un mot de passe réinitialisé. */
export function emailIdentifiants(o: { nom: string; email: string; motDePasse: string; site: string; reinitialisation?: boolean }) {
  const sujet = o.reinitialisation ? 'Votre nouveau mot de passe temporaire' : 'Votre accès à la base de connaissance MASOFT';
  const intro = o.reinitialisation
    ? 'Votre mot de passe a été réinitialisé par un administrateur.'
    : 'Un compte a été créé pour vous sur la base de connaissance MASOFT.';
  const html = gabarit(
    `Bonjour ${echap(o.nom)},`,
    `<p style="margin:0 0 12px">${intro} Voici vos identifiants :</p>
<p style="margin:0 0 12px;background:#f6f4ef;border-radius:12px;padding:14px 16px">Adresse : <b>${echap(o.site)}</b><br>Email : <b>${echap(o.email)}</b><br>Mot de passe temporaire : <b style="font-family:Consolas,monospace">${echap(o.motDePasse)}</b></p>
<p style="margin:0">À votre première connexion, il vous sera demandé de choisir votre propre mot de passe.</p>`,
    { lien: `${o.site}/login`, texte: 'Se connecter' },
  );
  const texte = `Bonjour ${o.nom},\n\n${intro} Voici vos identifiants :\n\nAdresse : ${o.site}\nEmail : ${o.email}\nMot de passe temporaire : ${o.motDePasse}\n\nÀ votre première connexion, il vous sera demandé de choisir votre propre mot de passe.`;
  return { sujet, html, texte };
}

/** Prévient un membre des dossiers, documents ou solutions qu'il peut désormais lire. */
export function emailNouveauxAcces(o: { nom: string; elements: string[]; site: string }) {
  const max = 15;
  const liste = o.elements.slice(0, max);
  const reste = o.elements.length - liste.length;
  const html = gabarit(
    `Bonjour ${echap(o.nom)},`,
    `<p style="margin:0 0 12px">De nouveaux contenus sont disponibles pour vous sur la base de connaissance :</p>
<ul style="margin:0 0 12px;padding-left:20px">${liste.map((e) => `<li style="margin:4px 0">${echap(e)}</li>`).join('')}${reste > 0 ? `<li style="margin:4px 0;color:#64748b">et ${reste} autre${reste > 1 ? 's' : ''}</li>` : ''}</ul>`,
    { lien: o.site, texte: 'Ouvrir la base de connaissance' },
  );
  const texte = `Bonjour ${o.nom},\n\nDe nouveaux contenus sont disponibles pour vous sur la base de connaissance :\n\n${liste.map((e) => `- ${e}`).join('\n')}${reste > 0 ? `\n- et ${reste} autre(s)` : ''}\n\n${o.site}`;
  return { sujet: 'Nouveaux contenus disponibles pour vous', html, texte };
}

type Attribution = { dossier: string | null; document_id: string | null; solution_id: string | null };

/** Libellés lisibles des attributions : « Dossier Guide », titre du document, symptôme de la solution. */
export async function libellesAcces(lignes: Attribution[]) {
  const db = createAdminClient();
  const docIds = lignes.flatMap((l) => (l.document_id ? [l.document_id] : []));
  const solIds = lignes.flatMap((l) => (l.solution_id ? [l.solution_id] : []));
  const [{ data: docs }, { data: sols }] = await Promise.all([
    docIds.length ? db.from('documents').select('id, titre').in('id', docIds) : Promise.resolve({ data: [] as { id: string; titre: string }[] }),
    solIds.length ? db.from('solutions').select('id, symptome').in('id', solIds) : Promise.resolve({ data: [] as { id: string; symptome: string }[] }),
  ]);
  const titres = new Map((docs ?? []).map((d) => [d.id, d.titre]));
  const symptomes = new Map((sols ?? []).map((s) => [s.id, s.symptome]));
  return lignes.flatMap((l) =>
    l.dossier != null ? [`Dossier « ${l.dossier} »`]
      : l.document_id ? (titres.has(l.document_id) ? [titres.get(l.document_id)!] : [])
        : l.solution_id && symptomes.has(l.solution_id) ? [`Solution : ${symptomes.get(l.solution_id)}`] : [],
  );
}

/**
 * Prévient chaque membre (pas les admins) des nouveaux contenus qu'il peut lire.
 * Renvoie le nombre de membres prévenus.
 */
export async function prevenirMembres(userIds: string[], nouveaux: Attribution[], site: string) {
  if (!emailActif() || !userIds.length || !nouveaux.length) return 0;
  const db = createAdminClient();
  const { data: profils } = await db.from('profils').select('user_id, nom, email, role').in('user_id', userIds);
  const elements = await libellesAcces(nouveaux);
  if (!elements.length) return 0;
  const envois = await Promise.all(
    (profils ?? [])
      .filter((p) => p.role === 'membre')
      .map((p) => {
        const m = emailNouveauxAcces({ nom: p.nom || p.email.split('@')[0], elements, site });
        return envoyerEmail(p.email, m.sujet, m.html, m.texte);
      }),
  );
  return envois.filter((e) => e.envoye).length;
}
