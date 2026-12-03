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
}
