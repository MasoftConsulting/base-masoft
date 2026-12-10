import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { extractContent } from './extract';

const MODEL = 'claude-opus-5-5';
const MAX_TEXTE = 120_000; // ~30k tokens : largement assez pour décrire un document
const MAX_PDF = 20 * 1024 * 1024; // au-delà, on passe par le texte extrait
const MAX_IMAGE = 5 * 1024 * 1024; // limite de l'API pour une image

const SYSTEM = `Tu rédiges les descriptions des documents de la base de connaissances interne de MASOFT Consulting (MASC), \
intégrateur de solutions SHARP (multifonctions, Smart Office, affichage) et de services Microsoft / Data Insight. \
Les équipes (support, techniciens, commerciaux) parcourent et cherchent ces documents ; la description les aide \
à savoir, sans ouvrir le fichier, ce qu'il contient et dans quel cas s'en servir.

Rédige en français une description de 1 à 3 phrases (environ 200 à 450 caractères) qui :
- dit d'abord ce qu'est le document (guide, procédure, catalogue, fiche technique, capture d'écran, présentation…) et son sujet précis ;
- résume ce qu'il couvre concrètement (étapes, menus, modèles, fonctions, offres…) avec les termes exacts qu'on y trouve et qu'un collègue taperait dans la recherche (noms de modèles, de menus, de logiciels) ;
- indique, si c'est utile, à qui il sert ou dans quelle situation l'utiliser.

Reste factuel : n'invente rien qui ne figure pas dans le document, pas de formule promotionnelle, \
pas de « Ce document… » répété ni de titre. Réponds uniquement par la description, en texte simple, sans guillemets ni mise en forme.`;

export class DescriptionImpossible extends Error {}

type Source =
  | { kind: 'pdf'; data: string }
  | { kind: 'image'; data: string; mediaType: 'image/png' | 'image/jpeg' }
  | { kind: 'texte'; text: string };

/** Choisit comment montrer le fichier au modèle : PDF natif, image, ou texte extrait. */
async function sourceFor(buf: Buffer, ext: string): Promise<Source> {
  if (ext === 'pdf' && buf.length <= MAX_PDF) return { kind: 'pdf', data: buf.toString('base64') };
  if (['png', 'jpg', 'jpeg'].includes(ext)) {
    if (buf.length > MAX_IMAGE) throw new DescriptionImpossible('Image trop lourde pour être analysée (max 5 Mo).');
    return { kind: 'image', data: buf.toString('base64'), mediaType: ext === 'png' ? 'image/png' : 'image/jpeg' };
  }
  let text = '';
  if (['pdf', 'docx', 'txt', 'md', 'csv'].includes(ext)) text = await extractContent(buf, ext, MAX_TEXTE);
  else if (['html', 'htm'].includes(ext)) {
    text = buf.toString('utf8')
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_TEXTE);
  } else {
    throw new DescriptionImpossible('Pas de proposition automatique pour ce type de fichier.');
  }
  if (text.length < 40) throw new DescriptionImpossible('Le document ne contient pas assez de texte lisible pour être décrit.');
  return { kind: 'texte', text };
}

async function demander(source: Source, contexte: string): Promise<string> {
  const contenu: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (source.kind === 'pdf') {
    contenu.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: source.data } });
  } else if (source.kind === 'image') {
    contenu.push({ type: 'image', source: { type: 'base64', media_type: source.mediaType, data: source.data } });
  } else {
    const tronque = source.text.length >= MAX_TEXTE ? ' (début du document seulement, il est long)' : '';
    contenu.push({ type: 'text', text: `<document>
${source.text}
</document>
Texte extrait du fichier${tronque}.` });
  }
  contenu.push({ type: 'text', text: `${contexte}

Propose la description de ce document.` });

  const client = new Anthropic(); // lit ANTHROPIC_API_KEY
  const res = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 8000,
    system: SYSTEM,
    messages: [{ role: 'user', content: contenu }],
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  });

  if (res.stop_reason === 'refusal') throw new DescriptionImpossible("L'IA n'a pas pu décrire ce document.");
  const texte = res.content
    .flatMap((b) => (b.type === 'text' ? [b.text] : []))
    .join('')
    .trim()
    .replace(/^["«\s]+|["»\s]+$/g, '');
  if (!texte) throw new DescriptionImpossible('Aucune proposition reçue, réessayez.');
  return texte;
}

/** Lit le document et propose une description pour la base de connaissances. */
export async function proposerDescription(
  buf: Buffer,
  meta: { filename: string; ext: string; folder?: string },
): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new DescriptionImpossible("Proposition automatique indisponible : ANTHROPIC_API_KEY n'est pas configurée.");
  }
  const contexte = `Nom du fichier : ${meta.filename}${meta.folder ? `
Dossier choisi : ${meta.folder}` : ''}`;
  const source = await sourceFor(buf, meta.ext);
  try {
    return await demander(source, contexte);
  } catch (e) {
    // PDF refusé tel quel (trop de pages, protégé…) : on retente avec son texte extrait.
    if (source.kind === 'pdf' && e instanceof Anthropic.BadRequestError) {
      const text = await extractContent(buf, 'pdf', MAX_TEXTE);
      if (text.length < 40) throw new DescriptionImpossible('Ce PDF ne contient pas de texte lisible à décrire.');
      return demander({ kind: 'texte', text }, contexte);
    }
    throw e;
  }
}
