export type FileKind = 'pdf' | 'docx' | 'xlsx' | 'html' | 'png' | 'jpg' | 'mp4' | 'zip' | 'txt' | 'unknown';

/** Un document de la base (table basedeconnaissance.documents). */
export interface KbEntry {
  id: string;
  title: string;
  filename: string;
  ext: string;
  kind: FileKind;
  folder: string;
  storagePath: string;
  createdAt: string;
  description: string;
  tags: string[];
  content: string;
  /** Numéro de la version courante du fichier (1 = fichier d'origine). */
  version: number;
  /** Date à laquelle le fichier courant a été mis en ligne. */
  fileUpdatedAt: string;
  versionNote: string;
  /** Visible par les seuls administrateurs. */
  confidentiel: boolean;
}

/** Ancienne version d'un fichier (table basedeconnaissance.document_versions). */
export interface DocVersion {
  id: string;
  numero: number;
  filename: string;
  kind: FileKind;
  size: number | null;
  note: string;
  onlineAt: string;
  onlineBy: string;
  archivedAt: string;
  archivedBy: string;
}

/** Une solution de diagnostic (table basedeconnaissance.solutions). */
export interface Solution {
  id: string;
  symptom: string;
  keywords: string[];
  steps: string[];
  documentIds: string[];
  category: string;
  source: 'seed' | 'user';
  updatedAt: string;
  /** Avis « Cette solution vous a-t-elle aidé ? » : votre réponse (null si aucune). */
  monAvis: boolean | null;
  /** Totaux des avis (renseignés pour les administrateurs uniquement). */
  avis: { oui: number; non: number } | null;
  /** Dans les favoris de l'utilisateur connecté. */
  favori: boolean;
}
