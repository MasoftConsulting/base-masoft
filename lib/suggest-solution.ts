import { MOTS_VIDES } from './mots-vides';
import type { KbEntry, Solution } from './types';

/**
 * Propose la catégorie et les mots-clés d'une solution à partir de ce qui est saisi
 * (symptôme, étapes, documents liés), sans IA : règles métier + vocabulaire des
 * solutions et documents déjà enregistrés.
 */

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const norm = (s: string) => sansAccents(s.toLowerCase()).replace(/[-_’']/g, ' ').replace(/\s+/g, ' ').trim();

// Indices par catégorie (texte normalisé : minuscules, sans accents).
const INDICES: Record<string, RegExp> = {
  Authentification: /\b(connexion|connecter|connecte|deconnect|login|mot de passe|mdp|session|badge|identifiant|compte|authentif|relogg|reloguer|mfa|sso|verrouill|acces refuse)/,
  Scan: /\b(scan|scanne|scanner|numeris|scan to mail|carnet d adresse|courriel|envoi par mail|vers (le |son |un )?mail|dossier partage)/,
  Impression: /\b(impression|imprim|papier|bourrage|toner|cartouche|consommable|magasin|bac|recto|verso|pilote|driver|file d attente|copie|photocop|agrafe|tambour)/,
  'Sécurité': /\b(certificat|ssl|tls|securite|pfx|https|chiffr|antivirus|pare feu|firewall)/,
  Cloud: /\b(cloud|oauth|onedrive|sharepoint|google drive|gmail|dropbox|office 365|microsoft 365|m365|outlook|jeton|token|azure)/,
  'Réseau': /\b(reseau|adresse ip|\bip\b|wifi|wi fi|dns|dhcp|ping|routeur|switch|cable|ethernet|smb|vpn|proxy)/,
  'Matériel': /\b(panne|bruit|ecran|tactile|alimentation|allume|firmware|piece|rouleau|four|kit|code erreur|erreur [a-z]?\d|materiel|capteur|moteur)/,
  Commercial: /\b(devis|offre|tarif|prix|contrat|mps|catalogue|prospect|vente|commande|facture)/,
};

// Mots trop vagues pour un symptôme.
const VAGUES = new Set([
  'utilisateur', 'utilisateurs', 'probleme', 'impossible', 'fonctionne', 'marche', 'arrive', 'reussi', 'reussit',
  'toujours', 'jamais', 'quelque', 'chose', 'message', 'apres', 'avant', 'lorsque', 'quand', 'veut', 'peux', 'peuvent',
  'erreur', 'essaye', 'essayer', 'fois', 'part', 'parfois', 'depuis', 'machine', 'appareil', 'poste', 'avoir', 'etre',
  'verifier', 'controler', 'tester', 'redemarrer', 'relancer', 'ouvrir', 'fermer', 'mettre', 'faire', 'cocher', 'valider',
  'demande', 'demander', 'integrer', 'guide', 'masc', 'sharp', 'fichiers ajoutes', 'images faq', 'doublon', 'faq', 'commercial',
]);

const vide = (mot: string) => MOTS_VIDES.has(mot) || MOTS_VIDES.has(sansAccents(mot)) || VAGUES.has(sansAccents(mot));

export type Proposition = { category: string; keywords: string[] };

export function proposerCategorieEtMotsCles(
  saisie: { symptom: string; steps: string[]; docs: KbEntry[] },
  contexte: { solutions: Solution[]; categories: string[] },
): Proposition {
  const symptome = norm(saisie.symptom);
  const etapes = norm(saisie.steps.join(' . '));
  const docsTexte = norm(saisie.docs.map((d) => `${d.title} ${d.tags.join(' ')}`).join(' . '));

  // ---- Catégorie ----
  const scores = new Map<string, number>();
  const ajouter = (cat: string, pts: number) => scores.set(cat, (scores.get(cat) ?? 0) + pts);
  for (const [cat, re] of Object.entries(INDICES)) {
    if (!contexte.categories.includes(cat)) continue;
    const g = new RegExp(re.source, 'g');
    ajouter(cat, 3 * (symptome.match(g)?.length ?? 0) + (etapes.match(g)?.length ?? 0) + (docsTexte.match(g)?.length ?? 0));
  }
  // Ce que l'équipe a déjà classé : une solution existante proche tire vers sa catégorie.
  const motsSymptome = new Set(symptome.split(' ').filter((m) => m.length >= 4 && !vide(m)));
  for (const s of contexte.solutions) {
    if (!contexte.categories.includes(s.category)) continue;
    const ref = new Set(norm(`${s.symptom} ${s.keywords.join(' ')}`).split(' '));
    const communs = [...motsSymptome].filter((m) => ref.has(m)).length;
    if (communs) ajouter(s.category, communs * 1.5);
  }
  const [meilleure] = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const category = meilleure && meilleure[1] > 0 ? meilleure[0] : 'Divers';

  // ---- Mots-clés ----
  const candidats = new Map<string, { score: number; ordre: number; forme: string }>();
  let ordre = 0;
  const proposer = (mot: string, score: number) => {
    const brut = mot.trim();
    const m = brut.toLowerCase();
    if (!m || m.length < 2 || vide(m)) return;
    // Sigles et références gardent leurs majuscules (SMTP, BP-50C26), le reste en minuscules.
    const forme = brut === brut.toUpperCase() && /\p{L}/u.test(brut) ? brut : m;
    const c = candidats.get(m) ?? { score: 0, ordre: ordre++, forme };
    c.score += score;
    candidats.set(m, c);
  };

  // 1. Vocabulaire déjà utilisé (mots-clés des solutions, tags des documents) retrouvé dans la saisie.
  const vocabulaire = new Set<string>();
  for (const s of contexte.solutions) s.keywords.forEach((k) => vocabulaire.add(k));
  for (const d of saisie.docs) d.tags.forEach((t) => vocabulaire.add(t));
  for (const terme of vocabulaire) {
    const t = norm(terme);
    if (t.length < 3 || vide(t)) continue;
    const re = new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
    if (re.test(symptome)) proposer(terme.replace(/-/g, ' '), 4);
    else if (re.test(etapes)) proposer(terme.replace(/-/g, ' '), 1.5);
  }

  // 2. Expressions connues (plusieurs mots) présentes dans la saisie.
  const EXPRESSIONS = ['mot de passe', 'scan to mail', 'carnet d adresses', 'recto verso', 'adresse ip', 'dossier partage', 'code erreur',
    'file d attente', 'bourrage papier', 'format papier', 'compte local', 'page web', 'certificat ssl'];
  for (const e of EXPRESSIONS) {
    if (symptome.includes(e)) proposer(e.replace(' d ', " d'"), 4);
    else if (etapes.includes(e)) proposer(e.replace(' d ', " d'"), 2);
  }

  // 3. Mots porteurs du symptôme (et références : MX-3071, BP-50C26, OSA…).
  const brut = saisie.symptom.match(/[\p{L}\p{N}][\p{L}\p{N}\-]*/gu) ?? [];
  for (const mot of brut) {
    const ref = /\d/.test(mot) && /\p{L}/u.test(mot);
    const sigle = mot.length >= 2 && mot === mot.toUpperCase() && /\p{L}/u.test(mot);
    if (ref || sigle) proposer(mot, 3.5);
    else if (mot.length >= 4) proposer(mot, 3);
  }
  // Références citées dans les étapes.
  for (const mot of saisie.steps.join(' ').match(/\b[\p{L}]+[\-]?\d[\p{L}\p{N}\-]*/gu) ?? []) proposer(mot, 1);

  // Les expressions (« adresse IP », « mot de passe ») passent avant les mots isolés qu'elles contiennent.
  const tries = [...candidats.values()].sort((a, b) => b.score - a.score || a.ordre - b.ordre).map((c) => c.forme);
  const expressions = tries.filter((m) => norm(m).includes(' '));
  const motsDesExpressions = new Set(expressions.flatMap((e) => norm(e).split(' ')));
  const keywords: string[] = [];
  for (const m of tries) {
    const n = norm(m);
    if (!n.includes(' ') && motsDesExpressions.has(n)) continue;
    if (keywords.some((k) => norm(k) === n || norm(k).includes(n) || n.includes(norm(k)))) continue;
    keywords.push(m);
    if (keywords.length === 6) break;
  }
  return { category, keywords };
}
