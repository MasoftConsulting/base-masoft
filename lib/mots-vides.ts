/** Mots trop courants pour servir de mots-clés (partagé serveur / navigateur). */
export const MOTS_VIDES = new Set(`
alors aussi autre autres avant avec avoir bien cela celle celui cette ceux chaque comme comment dans depuis des deux doit donc dont elle elles encore entre est étant être fait faire faut leur leurs lors mais même moins nous notre nos par pas peut plus pour pouvez pourquoi puis quand que quel quelle quels qui sans selon ses son sont sous sur tous tout toute toutes très une vers vos votre vous ainsi afin cliquer cliquez clique suivant suivante suivantes page pages appuyer appuyez allez aller accéder sélectionner
sélectionnez choisir choisissez saisir entrer figure haut bas droite gauche dessus dessous ensuite besoin exemple voir point cas ligne lignes oui non masoft masc soft consulting copyright rights reserved sharp
the and for with that this from your you are can will not have has all into when then than
`.split(/\s+/).filter(Boolean));
