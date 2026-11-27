import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';

export const runtime = 'nodejs';

const FILE = path.join(process.cwd(), 'data', 'articles.json');

const Article = z.object({
  symptom: z.string().min(3),
  category: z.string().default('Divers'),
  keywords: z.array(z.string()).default([]),
  steps: z.array(z.string().min(1)).min(1),
  files: z.array(z.string()).default([]),
});

const load = (): any[] =>
  fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
const save = (a: any[]) => {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(a, null, 2));
};

export async function GET() {
  return Response.json(load());
}

export async function POST(req: Request) {
  const parsed = Article.safeParse(await req.json());
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const all = load();
  const article = {
    id: crypto.randomBytes(5).toString('hex'),
    ...parsed.data,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    source: 'user',
  };
  all.push(article);
  save(all);
  return Response.json(article, { status: 201 });
}