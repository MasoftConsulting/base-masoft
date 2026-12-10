import mammoth from 'mammoth';
import { getDocumentProxy } from 'unpdf';
import { cleanTitle } from './extract';

/**
 * Brouillon de description sans IA : on repère la structure du document
 * (titre, intertitres, première phrase utile, termes fréquents) et on l'assemble.
 */

type Structure = { titre?: string; intertitres: string[]; paragraphes: string[] };

const MAX_PAGES = 20;
const PRIVE = /[-�]/g;
const propre = (s: string) => s.replace(PRIVE, ' ').replace(/\s+/g, ' ').trim();

// ---------- Lecture de la structure ----------

/** PDF : une ligne écrite nettement plus gros que le corps du texte est un titre. */
async function structurePdf(buf: Buffer): Promise<Structure> {
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const lignes: Array<{ texte: string; taille: number; page: number }> = [];
  for (let p = 1; p <= Math.min(pdf.numPages, MAX_PAGES); p++) {
    const page = await pdf.getPage(p);
    const { items } = await page.getTextContent();
    let courante = { texte: '', taille: 0, y: NaN };
    const pousser = () => {
      const t = propre(courante.texte);
      if (t) lignes.push({ texte: t, taille: courante.taille, page: p });
      courante = { texte: '', taille: 0, y: NaN };
    };
    for (const it of items as Array<{ str?: string; transform?: number[]; height?: number; hasEOL?: boolean }>) {
      if (typeof it.str !== 'string' || !it.transform) continue;
      const y = it.transform[5];
      const taille = Math.round(Math.abs(it.height || it.transform[3] || 0) * 10) / 10;
      if (!Number.isNaN(courante.y) && Math.abs(y - courante.y) > 2) pousser();
      if (it.str.trim()) {
        courante.texte += (courante.texte && !courante.texte.endsWith(' ') ? ' ' : '') + it.str;
        courante.taille = Math.max(courante.taille, taille);
        courante.y = y;
      }
      if (it.hasEOL) pousser();
    }
    pousser();
  }
  if (!lignes.length) return { intertitres: [], paragraphes: [] };

  // Taille du corps de texte = taille la plus fréquente (pondérée par la longueur).
  const poids = new Map<number, number>();
  for (const l of lignes) poids.set(l.taille, (poids.get(l.taille) ?? 0) + l.texte.length);
  const corps = [...poids.entries()].sort((a, b) => b[1] - a[1])[0][0];

  const estTitre = (l: (typeof lignes)[number]) =>
    l.taille >= corps * 1.2 && l.texte.length >= 3 && l.texte.length <= 90 && /\p{L}{3}/u.test(l.texte);

  const titres = lignes.filter(estTitre);
  const page1 = titres.filter((l) => l.page === 1);
  const titre = page1.sort((a, b) => b.taille - a.taille)[0]?.texte;

  // Paragraphes : lignes de corps consécutives recollées.
  const paragraphes: string[] = [];
  let bloc = '';
  for (const l of lignes) {
    if (estTitre(l)) { if (bloc) paragraphes.push(bloc); bloc = ''; continue; }
    bloc += (bloc ? ' ' : '') + l.texte;
    if (/[.!?:]$/.test(l.texte)) { paragraphes.push(bloc); bloc = ''; }
  }
  if (bloc) paragraphes.push(bloc);

  return { titre, intertitres: titres.map((l) => l.texte).filter((t) => t !== titre), paragraphes };
}

/** HTML (Word converti ou page HTML) : on lit les balises h1-h3 et p. */
function structureHtml(html: string): Structure {
  // Balises en ligne (span, b…) recollées sans espace : certaines pages mettent une balise par lettre.
  const texte = (s: string) => propre(s.replace(/<\/?(?:span|a|b|i|em|strong|u|font|sup|sub)\b[^>]*>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<'));
  html = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ');
  const tout = (re: RegExp) => [...html.matchAll(re)].map((m) => texte(m[2] ?? m[1])).filter(Boolean);
  const h1 = tout(/<h1[^>]*>([\s\S]*?)<\/h1>/gi);
  const titreHtml = tout(/<title[^>]*>([\s\S]*?)<\/title>/gi)[0];
  const titre = h1[0] ?? titreHtml;
  let paragraphes = tout(/<(?:p|li)[^>]*>([\s\S]*?)<\/(?:p|li)>/gi);
  if (paragraphes.join('').length < 80) {
    // Page construite sans <p> : on découpe le corps sur les blocs.
    const corps = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
    paragraphes = corps.split(/<\/(?:div|section|td|h[1-6])>|<br\s*\/?>/i).map(texte).filter((t) => t.length > 2);
  }
  return { titre, intertitres: [...h1.slice(1), ...tout(/<h([23])[^>]*>([\s\S]*?)<\/h\1>/gi)], paragraphes };
}

/** Texte / Markdown : lignes « # » = titres, blocs séparés par une ligne vide = paragraphes. */
function structureTexte(txt: string): Structure {
  const blocs = txt.replace(PRIVE, ' ').split(/\r?\n\s*\r?\n/).map((b) => b.trim()).filter(Boolean);
  const intertitres: string[] = [];
  const paragraphes: string[] = [];
  for (const b of blocs) {
    const m = /^#{1,3}\s+(.+)$/m.exec(b);
    if (m && b.split('\n').length === 1) intertitres.push(propre(m[1]));
    else paragraphes.push(propre(b.replace(/^#+\s+/gm, '')));
  }
  return { titre: intertitres.shift(), intertitres, paragraphes };
}

// ---------- Assemblage ----------

const TYPES: Array<[RegExp, string]> = [
  [/documentation technique/i, 'Documentation technique'],
  [/note d.\s?information|note technique/i, 'Note technique'],
  [/\bfaq\b|questions fr[ée]quentes/i, 'FAQ'],
  [/proc[ée]dure|mode op[ée]ratoire/i, 'Procédure'],
  [/\bguide\b|tutori|pas [àa] pas/i, 'Guide'],
  [/manuel|notice|user guide|mode d'emploi/i, 'Manuel'],
  [/catalogue|plaquette|brochure|roll ?up/i, 'Document commercial'],
  [/fiche technique|sp[ée]cifications|datasheet/i, 'Fiche technique'],
  [/certificat/i, 'Certificat'],
  [/contrat|conditions g[ée]n[ée]rales/i, 'Contrat'],
  [/rapport|compte rendu/i, 'Rapport'],
  [/formulaire/i, 'Formulaire'],
  [/pr[ée]sentation/i, 'Présentation'],
  [/formation/i, 'Support de formation'],
];

const MOTS_VIDES = new Set(`
alors aussi autre autres avant avec avoir bien cela celle celui cette ceux chaque comme comment dans depuis des deux doit donc dont elle elles encore entre est étant être fait faire faut leur leurs lors mais même moins nous notre nos par pas peut plus pour pouvez pourquoi puis quand que quel quelle quels qui sans selon ses son sont sous sur tous tout toute toutes très une vers vos votre vous ainsi afin cliquer cliquez clique suivant suivante suivantes page pages appuyer appuyez allez aller accéder sélectionner
sélectionnez choisir choisissez saisir entrer figure haut bas droite gauche dessus dessous ensuite besoin exemple voir point cas ligne lignes oui non masoft masc soft consulting copyright rights reserved sharp
the and for with that this from your you are can will not have has all into when then than
`.split(/\s+/).filter(Boolean));

/** Retire la numérotation (« 1.2 », « II. », « Étape 3 : ») et les points de suite d'un sommaire. */
function nettoieIntertitre(t: string): string {
  return t
    .replace(/\.{3,}.*$/, '')
    .replace(/^(\d+(\.\d+)*|[IVX]+)[.)\-–:]?\s+/i, '')
    .replace(/\s+\d+$/, '')
    .trim();
}

const parasites =
  /^(sommaire|table des mati[èe]res|contents|introduction|conclusion|annexes?|fin|page \d+|\d+|machine translated by google|note d.\s?information)$/i;

/** Un vrai titre : au moins deux mots, pas un intertitre numéroté ni un bandeau générique. */
const titreValable = (t?: string): t is string =>
  !!t && t.length <= 90 && !parasites.test(t.trim()) && !/^\d+[.)\-\s]/.test(t) && t.trim().split(/\s+/).filter((m) => /\p{L}{2,}/u.test(m)).length >= 2;

function phraseUtile(paragraphes: string[], dejaVus: string[]): string | undefined {
  for (const p of paragraphes) {
    for (const s of p.split(/(?<=[.!?])\s+/)) {
      let phrase = s.trim();
      // Titre recopié en tête de paragraphe (« 1 PROCEDURE … 1 - Cliquer… ») : on l'enlève.
      for (const d of dejaVus) {
        const i = d ? phrase.toLowerCase().indexOf(d.toLowerCase()) : -1;
        if (i >= 0 && i < 6) phrase = phrase.slice(i + d.length).replace(/^[\s\d.)\-–:]+/, '').trim();
      }
      if (phrase) phrase = phrase[0].toUpperCase() + phrase.slice(1);
      const mots = phrase.split(/\s+/);
      if (mots.length < 8 || phrase.length > 260 || /[:;,]$/.test(phrase) || phrase.includes('•')) continue;
      if (mots.filter((m) => /\d/.test(m)).length > 3) continue; // liste de références
      if (/\s\d{1,3}(\s+\d{1,3})*\.?$/.test(phrase)) continue; // ligne de sommaire terminée par des n° de page
      if (phrase === phrase.toUpperCase()) continue; // tout en majuscules : bandeau, pas une phrase
      if (/www\.|https?:|@|©|copyright|tous droits|t[ée]l\s*[:.]|\b\d{2}[ .]\d{2}[ .]\d{2}[ .]\d{2}\b/i.test(phrase)) continue;
      if (dejaVus.some((d) => d && phrase.includes(d))) continue;
      return /[.!?]$/.test(phrase) ? phrase : `${phrase}.`;
    }
  }
}

// Mots qui relient une expression (« mot de passe », « scan to mail », « carnet d'adresses »).
const LIENS = new Set(['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'à', 'au', 'aux', 'en', 'to', 'of', 'et']);

const motUtile = (m: string) =>
  m.length >= 3 && !MOTS_VIDES.has(m.toLowerCase()) && !LIENS.has(m.toLowerCase()) && !/^\d+$/.test(m);

/** Expressions de 2 ou 3 mots qui reviennent (« mot de passe », « fiche d'intervention »). */
function expressions(texte: string, deja: string): Array<{ n: number; forme: string }> {
  const compte = new Map<string, { n: number; forme: string }>();
  // On coupe aux ponctuations : une expression ne chevauche pas deux phrases ou deux éléments de liste.
  for (const morceau of texte.split(/[.,;:!?()«»"“”\[\]|/•·–—]+|\s-\s/)) {
    const mots = morceau.match(/[\p{L}\p{N}][\p{L}\p{N}\-]*|['’]/gu)?.filter((m) => m !== "'" && m !== '’') ?? [];
    for (let i = 0; i < mots.length; i++) {
      for (const n of [2, 3]) {
        const g = mots.slice(i, i + n);
        if (g.length < n || !motUtile(g[0]) || !motUtile(g[n - 1])) continue;
        if (g[0].toLowerCase() === g[n - 1].toLowerCase()) continue; // « MFP MFP »
        if (g.slice(1, -1).some((m) => !LIENS.has(m.toLowerCase()))) continue; // milieu : liaison seulement
        const forme = g.join(' ').replace(/\b([dl]) (?=\p{L})/giu, "$1'");
        const cle = forme.toLowerCase();
        if (deja.includes(cle)) continue;
        const c = compte.get(cle) ?? { n: 0, forme };
        c.n += 1;
        compte.set(cle, c);
      }
    }
  }
  return [...compte.values()].filter((c) => c.n >= 3).sort((a, b) => b.n - a.n);
}

function motsCles(texte: string, exclus: string): string[] {
  const deja = exclus.toLowerCase();
  const retenues: string[] = [];
  for (const e of expressions(texte, deja)) {
    const cle = e.forme.toLowerCase();
    // Une expression qui partage un mot avec une expression déjà retenue est un chevauchement
    // (« fin de vie » puis « vie remplacer », « mot de passe » puis « passe temporaire ») : on l'écarte.
    const motsE = cle.split(/[\s'’]+/).filter((m) => !LIENS.has(m));
    if (retenues.some((r) => r.toLowerCase().split(/[\s'’]+/).some((m) => motsE.includes(m)))) continue;
    retenues.push(e.forme === e.forme.toUpperCase() ? e.forme : e.forme.toLowerCase());
    if (retenues.length === 3) break;
  }
  const dansExpressions = retenues.join(' ').toLowerCase();

  const compte = new Map<string, { n: number; forme: string }>();
  for (const brut of texte.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]{2,}/gu) ?? []) {
    const forme = brut.replace(/^[ldjmnst][’']/i, '').replace(/[’'\-]+$/, '');
    const cle = forme.toLowerCase().replace(/(?<=\p{L}{4})s$/u, ''); // fiche / fiches : même mot
    if (cle.length < 4 || MOTS_VIDES.has(cle) || MOTS_VIDES.has(forme.toLowerCase()) || /^\d+$/.test(cle) || deja.includes(cle)) continue;
    if (dansExpressions.includes(cle)) continue;
    // Références (MX-3071, OSA, SMTP…) : plus parlantes que les mots courants.
    const bonus = /\d/.test(forme) && /\p{L}/u.test(forme) ? 3 : forme.length > 2 && forme === forme.toUpperCase() ? 2 : 1;
    const c = compte.get(cle) ?? { n: 0, forme };
    c.n += bonus;
    compte.set(cle, c);
  }
  const mots = [...compte.values()]
    .filter((c) => c.n >= 3)
    .sort((a, b) => b.n - a.n)
    .map((c) => (c.forme === c.forme.toUpperCase() ? c.forme : c.forme.toLowerCase()));
  return [...retenues, ...mots].slice(0, 6);
}

function assembler(s: Structure, meta: { filename: string; folder?: string }): string {
  const nomPropre = cleanTitle(meta.filename);
  const titre = titreValable(s.titre) ? s.titre.replace(/\s*[:–-]\s*$/, '') : nomPropre;
  const toutTexte = [titre, ...s.intertitres, ...s.paragraphes].join(' ');
  // Le nom du fichier prime, puis le titre, puis les premiers intertitres.
  const type =
    [meta.filename, titre, s.titre ?? '', s.intertitres.slice(0, 5).join(' ')]
      .map((h) => TYPES.find(([re]) => re.test(h))?.[1])
      .find(Boolean) ?? 'Document';

  const vus = new Set<string>();
  const sections = s.intertitres
    .map(nettoieIntertitre)
    .map((t) => t.replace(/^[✔✓•▪►\-–]\s*/, '').replace(/\s*[:?]$/, ''))
    .filter((t) => t.length >= 3 && t.length <= 60 && !parasites.test(t) && t.toLowerCase() !== titre.toLowerCase())
    .filter((t) => /^[\p{L}\p{N}«"]/u.test(t) && !/www\.|https?:|@/i.test(t))
    .filter((t) => t.includes(' ') || t !== t.toUpperCase()) // pas de mot isolé en capitales (marque, bandeau)
    .filter((t) => (vus.has(t.toLowerCase()) ? false : (vus.add(t.toLowerCase()), true)))
    .slice(0, 5);

  const phrase = phraseUtile(s.paragraphes, [titre]);
  const cles = motsCles(toutTexte, `${titre} ${sections.join(' ')}`);

  const morceaux = [`${type} : ${titre}.`];
  if (phrase) morceaux.push(phrase);
  if (sections.length) morceaux.push(`Sections : ${sections.join(', ')}.`);
  if (cles.length) morceaux.push(`Mots-clés : ${cles.join(', ')}.`);
  return morceaux.join(' ');
}

export class BrouillonImpossible extends Error {}

/** Brouillon de description à partir du contenu du fichier, sans IA. */
export async function brouillonDescription(
  buf: Buffer,
  meta: { filename: string; ext: string; folder?: string },
): Promise<string> {
  let s: Structure;
  try {
    if (meta.ext === 'pdf') s = await structurePdf(buf);
    else if (meta.ext === 'docx') s = structureHtml((await mammoth.convertToHtml({ buffer: buf })).value);
    else if (['html', 'htm'].includes(meta.ext)) s = structureHtml(buf.toString('utf8'));
    else if (['txt', 'md', 'csv'].includes(meta.ext)) s = structureTexte(buf.toString('utf8'));
    else throw new BrouillonImpossible('Pas de brouillon automatique pour ce type de fichier (image, vidéo, Excel…).');
  } catch (e) {
    if (e instanceof BrouillonImpossible) throw e;
    throw new BrouillonImpossible('Le document n\'a pas pu être lu.');
  }
  const texte = [...s.intertitres, ...s.paragraphes].join(' ');
  if (texte.length < 40) throw new BrouillonImpossible('Le document ne contient pas de texte lisible (PDF scanné ?).');
  return assembler(s, meta);
}
