import 'server-only';

/** Enveloppe un handler d'API : convertit les Response levées et les erreurs en réponses JSON. */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof Response) return e;
      console.error(e);
      return Response.json({ error: (e as Error).message ?? 'Erreur serveur' }, { status: 500 });
    }
  };
}

export const bad = (error: unknown, status = 400) => Response.json({ error }, { status });
