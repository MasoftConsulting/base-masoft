import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

export const runtime = 'nodejs';
const FILE = path.join(process.cwd(), 'data', 'overrides.json');

const Body = z.object({
  relativePath: z.string(),
  title: z.string().optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

export async function PATCH(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });

  const overrides = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
  overrides[parsed.data.relativePath] = {
    ...(overrides[parsed.data.relativePath] ?? {}),
    ...parsed.data,
  };
  fs.writeFileSync(FILE, JSON.stringify(overrides, null, 2));

  // Mise à jour immédiate de kb.json pour que ça s'affiche sans redémarrer
  const kbPath = path.join(process.cwd(), 'data', 'kb.json');
  const kb = JSON.parse(fs.readFileSync(kbPath, 'utf8'));
  const e = kb.entries.find((x: any) => x.relativePath === parsed.data.relativePath);
  if (e) Object.assign(e, parsed.data);
  fs.writeFileSync(kbPath, JSON.stringify(kb, null, 2));

  return Response.json({ ok: true });
}