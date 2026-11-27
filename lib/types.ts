export type FileKind = 'pdf' | 'docx' | 'xlsx' | 'html' | 'png' | 'jpg' | 'mp4' | 'zip' | 'folder' | 'unknown';

export interface KbEntry {
  id: string;
  name: string;
  title: string;
  filename: string;
  ext: string;
  kind: FileKind;
  folder: string;
  relativePath: string;
  createdAt: string;
  description: string;
  tags: string[];
  content?: string; // <-- NOUVEAU : le texte extrait du document
}

export interface Solution {
  id: string;
  symptom: string;
  keywords: string[];
  steps: string[];
  files: string[];
  category?: string;
  source?: 'seed' | 'user';
}

export interface KbData {
  generatedAt: string;
  root: string;
  entries: KbEntry[];
}