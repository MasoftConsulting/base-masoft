import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/supabase/config';

const PUBLIC = ['/login'];

export async function middleware(request: NextRequest) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    const missing = [!SUPABASE_URL && 'NEXT_PUBLIC_SUPABASE_URL', !SUPABASE_ANON_KEY && 'NEXT_PUBLIC_SUPABASE_ANON_KEY']
      .filter(Boolean)
      .join(', ');
    return new NextResponse(
      `Configuration incomplète : variable(s) d'environnement manquante(s) : ${missing}.\n` +
        `Ajoutez-les dans les réglages du projet (Vercel > Settings > Environment Variables), puis redéployez.`,
      { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } },
    );
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC.some((p) => path === p || path.startsWith(p + '/'));

  if (!data.user && !isPublic) {
    if (path.startsWith('/api/')) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = path === '/' ? '' : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }

  // Mot de passe par défaut ou réinitialisé : il faut le changer avant d'aller plus loin
  const PREMIERE = '/premiere-connexion';
  if (data.user?.app_metadata?.changer_mot_de_passe && path !== PREMIERE && path !== '/api/compte/mot-de-passe') {
    if (path.startsWith('/api/')) {
      return NextResponse.json({ error: 'Changez d’abord votre mot de passe.' }, { status: 403 });
    }
    const url = request.nextUrl.clone();
    url.pathname = PREMIERE;
    url.search = '';
    return NextResponse.redirect(url);
  }
  if (data.user && path === PREMIERE && !data.user.app_metadata?.changer_mot_de_passe) {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }

  if (data.user && path === '/login') {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
};
