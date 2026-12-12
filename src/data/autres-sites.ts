export type AutreSite = {
  name: string;
  url: string;
  description: string;
  resume: string;
};

export const autresSites: AutreSite[] = [
  {
    name: 'Galerie photo',
    url: 'https://stan-bouchet.eu/',
    description: 'Mes photos, rangées en séries, à parcourir au hasard ou sur une carte.',
    resume: 'galerie photo de Stan Bouchet, rangée en séries, à parcourir au hasard ou sur une carte',
  },
  {
    name: 'Le Singe du Numérique',
    url: 'https://lesingedunumerique.fr/',
    description: "L'association que j'ai fondée pour comprendre le numérique sans jargon.",
    resume: "association fondée par Stan Bouchet pour comprendre le numérique sans jargon, gratuitement, quel que soit son niveau",
  },
  {
    name: 'Le Signal Clair',
    url: 'https://lesignalclair.fr/',
    description: "L'essentiel de l'actu tech et cyber en français, porté par l'association.",
    resume: "chaque jour, l'essentiel de l'actu tech et cyber en français, arnaques signalées comprises ; gratuit, sans publicité, porté par l'association Le Singe du Numérique",
  },
];

export const domaine = (url: string) => new URL(url).hostname;
