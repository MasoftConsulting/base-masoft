import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';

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
