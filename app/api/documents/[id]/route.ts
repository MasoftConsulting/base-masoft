import { z } from 'zod';
import { requireUser } from '@/lib/supabase/server';
import { BUCKET } from '@/lib/supabase/config';
import { handler, bad } from '@/lib/api';

type Ctx = { params: Promise<{ id: string }> };

const Patch = z.object({
  title: z.string().trim().min(1).optional(),
  description: z.string().trim().optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
  folder: z.string().trim().min(1).optional(),
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { supabase } = await requireUser();
  const parsed = Patch.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const { title, description, tags, folder } = parsed.data;

  const { error } = await supabase
    .from('documents')
    .update({ titre: title, description, tags, dossier: folder })
    .eq('id', id);
  if (error) return bad(error.message, 500);
  return Response.json({ ok: true });
});

export const DELETE = handler(async (_: Request, { params }: Ctx) => {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data: doc } = await supabase.from('documents').select('storage_path').eq('id', id).maybeSingle();
  if (!doc) return new Response('Introuvable', { status: 404 });

  const { data: anciennes } = await supabase.from('document_versions').select('storage_path').eq('document_id', id);

  const { error } = await supabase.from('documents').delete().eq('id', id);
  if (error) return bad(error.message, 500);
  const chemins = [...new Set([doc.storage_path, ...(anciennes ?? []).map((v) => v.storage_path)])];
  await supabase.storage.from(BUCKET).remove(chemins);
  return new Response(null, { status: 204 });
});
