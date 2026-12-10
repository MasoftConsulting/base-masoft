/** Mot de passe par défaut d'un nouveau compte : « prénom.nom » en minuscules, sans accents ni espaces.
 *  Ex. « Jean-Pierre » « Le Goff » → « jean-pierre.legoff ». */
export function motDePasseParDefaut(prenom: string, nom: string) {
  const net = (s: string) =>
    s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[\s'’]+/g, '');
  return `${net(prenom)}.${net(nom)}`;
}
