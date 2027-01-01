import { normaliser } from '../scripts/recherche';
import { ancreEngagement, ancreExperience } from './ancres';
import { fillDurations } from './durations';
import rawEngagement from './engagement.json';
import rawParcours from './parcours.json';
import { hasDetailPage, projectsOrdered, slugify, type Project } from './projects';

export type Preuve = { titre: string; url: string; texte?: string };

export type Competence = {
  id: string;
  nom: string;
  genre: 'Compétence' | 'Techno';
  mots: string;
  travail: Preuve[];
  projets: Preuve[];
  associations: Preuve[];
};

type Regle = {
  nom: string;
  /** Autres façons de la chercher. */
  mots?: string;
  /** Comparé aux étiquettes et aux titres « Sous le capot » des projets. */
  projets?: RegExp;
  /** Comparé aux phrases du parcours et des engagements. */
  textes?: RegExp;
};

// Les contenus se modifient depuis l'admin : les preuves sont retrouvées dans
// les textes à chaque construction, rien n'est à recopier ici. Les motifs
// s'appliquent à un texte sans accent, sans majuscule et sans ponctuation.
const FAMILLES: { titre: string; regles: Regle[] }[] = [
  {
    titre: 'Informatique interne',
    regles: [
      { nom: 'Support aux utilisateurs', mots: 'helpdesk help desk assistance dépannage', textes: /\bsupport utilisateur/ },
      { nom: 'Parc informatique et MDM', mots: 'ordinateurs postes macOS Windows Linux matériel', textes: /gestion.* parc\b|\bmdm\b|ordinateurs|macos windows linux/ },
      { nom: 'Arrivées et départs', mots: 'onboarding offboarding accès comptes', textes: /\barrivees\b|onboarding/ },
      { nom: 'Budget et achats', mots: 'finance trésorerie fournisseurs', textes: /budget|\bachats\b|tresorier|gestion financiere/ },
      { nom: 'Sécurité informatique', mots: 'cybersécurité sécurité', projets: /^securite$|webauthn/, textes: /cybersecurite|securite de conformite|outils et la securite/ },
      { nom: 'Conformité et vie privée', mots: 'ISO 27001 RGPD gouvernance données personnelles', projets: /^vie privee$/, textes: /iso 27001/ },
    ],
  },
  {
    titre: 'IA et automatisation',
    regles: [
      { nom: 'Intelligence artificielle (IA)', mots: 'IA générative LLM Claude ChatGPT Mistral', projets: /^ia$|claude|mistral|\bmcp\b/, textes: /\bia\b/ },
      { nom: 'API et intégrations', mots: 'connecteurs REST', projets: /\bapi\b|google places/, textes: /\bapi\b/ },
      { nom: 'Automatisation', mots: 'workflows tâches automatiques', projets: /taches automatiques|github actions|bullmq/, textes: /automatis/ },
    ],
  },
  {
    titre: 'Conception et développement',
    regles: [
      { nom: 'Développement web', mots: 'développeur sites internet webmaster front back', projets: /^(astro|next js|react|php|payload cms)$/, textes: /sites? web|creation de sites|webmaster|cockpit/ },
      { nom: 'Applications installables et hors ligne', mots: 'PWA mobile notifications', projets: /\bpwa\b|hors ligne|web push/ },
      { nom: 'Application Mac', mots: 'macOS Apple Swift', projets: /swiftui/ },
      { nom: 'Données et bases de données', mots: 'SQL open data', projets: /postgresql|sqlite|redis|donnees publiques/ },
      { nom: 'Temps réel', mots: 'direct synchronisation', projets: /websocket|temps reel/ },
      { nom: 'Accessibilité et handicap', mots: 'a11y RGAA WCAG référent inclusion', projets: /accessibilite|rgaa/, textes: /\bhandicap/ },
      { nom: 'Ergonomie et refonte', mots: 'UX UI design interface', projets: /^ux$|refonte/, textes: /refonte/ },
      { nom: 'Référencement', mots: 'SEO Google', projets: /\bseo\b|referencement/ },
      { nom: 'Tests et fiabilité', mots: 'qualité tests automatiques', projets: /fiabilite|playwright|vitest/ },
    ],
  },
  {
    titre: 'Équipe et transmission',
    regles: [
      { nom: 'Management d’équipe', mots: 'encadrement manager équipe', textes: /management d(e quipe| equipe|irect)|encadrement|employeur/ },
      { nom: 'Formation et pédagogie', mots: 'former expliquer sensibilisation mentorat', projets: /pedagogie/, textes: /\bformations? (?!suivies|permis)|pedagogique|mentorat|sensibilisation|initiation/ },
      { nom: 'Documentation', mots: 'procédures mémos', textes: /\bdocumentation\b/ },
      { nom: 'Gestion d’association', mots: 'bénévolat président trésorier conseil', textes: /^(president|tresorier|membre du conseil)/ },
      { nom: 'Secourisme', mots: 'SST sauveteur secouriste du travail premiers secours pompier urgence', textes: /secouris|\bsst\b|sapeur pompier/ },
    ],
  },
  {
    titre: 'Image',
    regles: [
      { nom: 'Photographie', mots: 'photo photographe', projets: /photographie|\braw\b/, textes: /\bphotos?\b|photographe/ },
      { nom: 'Vidéo', mots: 'montage tournage cadreur', textes: /\bvideo\b|cadreur|captation/ },
      { nom: 'Identité visuelle', mots: 'logo charte graphique graphisme', textes: /chartes? graphique|image de marque/ },
    ],
  },
];

/** Outils cités dans le parcours ou les engagements, en plus des étiquettes des projets. */
const OUTILS = ['Google Workspace', 'Slack', 'Notion', '1Password', 'FleetDM', 'WordPress', 'Joomla', 'DaVinci Resolve'];
const SURNOMS: Record<string, string> = { 'pwa hors ligne': 'PWA' };
const MOTS_TECHNO: Record<string, string> = {
  TypeScript: 'ts', JavaScript: 'js', PostgreSQL: 'postgres sql', 'Node.js': 'nodejs', 'Next.js': 'nextjs', Kubernetes: 'k8s',
};

const parcours = fillDurations(rawParcours);
const engagement = fillDurations(rawEngagement);

const travail = parcours.experiences.map((xp) => ({
  titre: `${xp.role.replace(/ \(.*\)$/, '')}, ${xp.company}`,
  url: `/parcours/#${ancreExperience(xp)}`,
  lignes: [...xp.highlights, xp.role, ...xp.summary.split(/(?<=[.!?])\s+/)],
}));
const associations = engagement.timeline.map((e) => ({
  titre: e.title,
  url: `/engagement-associatif/#${ancreEngagement(e)}`,
  lignes: [e.title, ...(e.details ?? []), e.text],
}));

const preuves = (sources: typeof travail, motif?: RegExp): Preuve[] =>
  motif
    ? sources.flatMap(({ titre, url, lignes }) => {
        const texte = lignes.find((l) => motif.test(normaliser(l)));
        return texte ? [{ titre, url, texte: titre.startsWith(texte) ? undefined : texte }] : [];
      })
    : [];

const lienProjet = (p: Project): Preuve => ({ titre: p.name, url: hasDetailPage(p) ? `/projets/${p.slug}/` : '/projets/' });
const nombre = (c: Competence) => c.travail.length + c.projets.length + c.associations.length;

export const familles = FAMILLES.map(({ titre, regles }) => ({
  titre,
  competences: regles
    .map((r): Competence => ({
      id: slugify(r.nom),
      nom: r.nom,
      genre: 'Compétence',
      mots: r.mots ?? '',
      travail: preuves(travail, r.textes),
      projets: projectsOrdered
        .filter((p) => r.projets && [...p.tags, ...p.underTheHood.map((n) => n.title)].some((t) => r.projets!.test(normaliser(t))))
        .map(lienProjet),
      associations: preuves(associations, r.textes),
    }))
    .filter(nombre),
})).filter((f) => f.competences.length > 0);

const regles = FAMILLES.flatMap((f) => f.regles);
const nomTechno = (tag: string) => SURNOMS[normaliser(tag)] ?? tag;
/** « Accessibilité » ou « Pédagogie » sont des compétences, pas des technologies. */
const SAVOIR_FAIRE = /^(accessibilite|pedagogie|photographie|refonte|ux|seo local|donnees publiques)$/;

const nomsTechnos = [...new Set([...projectsOrdered.flatMap((p) => p.tags).filter((t) => !SAVOIR_FAIRE.test(normaliser(t))).map(nomTechno), ...OUTILS])];

export const technos: Competence[] = nomsTechnos
  .map((nom): Competence => {
    const motif = new RegExp(`\\b${normaliser(nom)}\\b`);
    return {
      id: `techno-${slugify(nom)}`,
      nom,
      genre: 'Techno',
      mots: MOTS_TECHNO[nom] ?? '',
      travail: preuves(travail, motif),
      projets: projectsOrdered.filter((p) => p.tags.some((t) => nomTechno(t) === nom)).map(lienProjet),
      associations: preuves(associations, motif),
    };
  })
  .filter(nombre)
  .sort((a, b) => nombre(b) - nombre(a) || a.nom.localeCompare(b.nom, 'fr'));

export const competences: Competence[] = [...familles.flatMap((f) => f.competences), ...technos];

/** Où mène une étiquette : sa technologie, sinon la compétence qui la contient, sinon nulle part. */
export const lienEtiquette = (etiquette: string): string | null => {
  const techno = technos.find((t) => t.nom === nomTechno(etiquette));
  if (techno) return `/competences/#${techno.id}`;
  const cle = normaliser(etiquette);
  const regle = regles.find((r) => normaliser(r.nom) === cle || r.projets?.test(cle) || r.textes?.test(cle));
  const trouvee = regle && competences.find((c) => c.nom === regle.nom);
  return trouvee ? `/competences/#${trouvee.id}` : null;
};

export const bilan = (c: Competence) =>
  [
    [c.travail.length, 'expérience'],
    [c.projets.length, 'projet'],
    [c.associations.length, 'engagement'],
  ]
    .filter(([n]) => n)
    .map(([n, mot]) => `${n} ${mot}${(n as number) > 1 ? 's' : ''}`)
    .join(' · ');
