/** Extension en minuscules d'un nom de fichier (« Guide.PDF » → « pdf »). */
export const extOf = (filename: string) =>
  (/\.([a-z0-9]{1,5})$/i.exec(filename)?.[1] ?? '').toLowerCase();
