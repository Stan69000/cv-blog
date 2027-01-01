import type { Entree } from '../pages/recherche.json';

export interface Resultat {
  entree: Entree;
  extrait: string;
}

const VIDES = new Set('a au aux avec c ce d dans de des du en est et j je l la le les ma mes mon n ou par pour qu que qui s sur un une'.split(' '));

export const normaliser = (texte: string) =>
  texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const motsCherches = (requete: string) => {
  const mots = normaliser(requete).split(' ').filter(Boolean);
  const utiles = mots.filter((m) => !VIDES.has(m));
  // Sans le « s » final, « associations » trouve aussi « association ».
  return (utiles.length ? utiles : mots).map((m) => (m.length > 4 ? m.replace(/[sx]$/, '') : m));
};

/** Début de mot seulement : « it » ne doit pas trouver « site ». */
const contient = (texte: string, mot: string) => ` ${texte}`.includes(` ${mot}`);

export function chercher(entrees: Entree[], requete: string, max = 20): Resultat[] {
  const mots = motsCherches(requete);
  if (mots.length === 0) return [];
  const phrase = mots.join(' ');
  const trouves: (Resultat & { points: number })[] = [];

  for (const entree of entrees) {
    const titre = normaliser(entree.titre);
    const texte = normaliser(entree.texte);
    const cles = normaliser(entree.mots ?? '');
    const detail = (entree.detail ?? []).map(normaliser);
    let points = titre === phrase ? 40 : titre.startsWith(phrase) ? 20 : 0;
    let dansDetail = false;

    const complet = mots.every((mot) => {
      if (contient(titre, mot)) points += 10;
      else if (contient(cles, mot)) points += 6;
      else if (contient(texte, mot)) points += 4;
      else if (detail.some((d) => contient(d, mot))) {
        points += 1;
        dansDetail = true;
      } else return false;
      // Mot entier : « télé » mène à la télé avant « télécharger ».
      if (` ${titre} ${cles} ${texte} `.includes(` ${mot} `)) points += 4;
      return true;
    });
    if (!complet) continue;
    // « react » : d'abord la compétence, qui réunit tout, puis chaque projet.
    if (entree.type === 'Compétence' || entree.type === 'Techno') points += 8;

    const nombre = detail.map((d) => mots.filter((mot) => contient(d, mot)).length);
    const meilleur = nombre.indexOf(Math.max(...nombre));
    trouves.push({ entree, points, extrait: dansDetail ? entree.detail![meilleur] : (entree.bilan ?? entree.texte) });
  }

  return trouves.sort((a, b) => b.points - a.points).slice(0, max);
}
