import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { ancreEngagement, ancreExperience } from '../data/ancres';
import { bilan, competences } from '../data/competences';
import cvData from '../data/cv.json';
import { fillDurations } from '../data/durations';
import rawEngagement from '../data/engagement.json';
import rawParcours from '../data/parcours.json';
import { hasDetailPage, projectsOrdered } from '../data/projects';
import siteConfig from '../data/site.json';

/** Une entrée de la recherche (Cmd K) : `detail` est cherché mais affiché seulement s'il contient les mots tapés, `bilan` est affiché mais jamais cherché. */
export interface Entree {
  type: 'Page' | 'Compétence' | 'Techno' | 'Projet' | 'Expérience' | 'Engagement' | 'Article';
  titre: string;
  texte: string;
  url: string;
  mots?: string;
  detail?: string[];
  bilan?: string;
}

// Un projet ou une expérience se trouve aussi par les compétences qu'il prouve,
// même quand le mot n'est pas dans son texte.
const liees = (url: string) => competences.filter((c) => [...c.travail, ...c.projets, ...c.associations].some((p) => p.url === url));
const noms = (url: string) => liees(url).map((c) => c.nom);

const enPhrases = (texte: string) => texte.split(/(?<=[.!?])\s+|\n+/).map((p) => p.trim()).filter(Boolean);

const sansMarkdown = (texte: string) =>
  texte
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^[#>\-*\d.\s]+/gm, '')
    .replace(/[*_`]/g, '');

export const GET: APIRoute = async () => {
  const parcours = fillDurations(rawParcours);
  const engagement = fillDurations(rawEngagement);

  const pages: Entree[] = [
    {
      type: 'Page', titre: 'CV', url: '/cv/', texte: 'Mon parcours sur une page, à lire ou à télécharger en PDF',
      mots: 'curriculum vitae résumé pdf télécharger imprimer compétences outils',
      detail: cvData.skills.map((s) => `${s.category} : ${Array.isArray(s.items) ? s.items.join(', ') : s.items}`),
    },
    {
      type: 'Page', titre: 'Parcours professionnel', url: '/parcours/', texte: 'Mes expériences et ce que je pilote aujourd’hui',
      mots: 'expérience emploi métier travail carrière',
      detail: [...parcours.currentScope.map((s) => `${s.title} : ${s.text}`), parcours.stack.join(', ')],
    },
    { type: 'Page', titre: 'Compétences', url: '/competences/', texte: 'Ce que je sais faire, et où je l’ai fait', mots: 'savoir-faire technologies technos outils stack' },
    { type: 'Page', titre: 'Projets', url: '/projets/', texte: 'Sites, applications et outils que j’ai conçus', mots: 'réalisations portfolio applications' },
    { type: 'Page', titre: 'Engagement associatif', url: '/engagement-associatif/', texte: 'Mes associations, d’hier et d’aujourd’hui', mots: 'bénévolat bénévole association' },
    ...(siteConfig.blogPublished
      ? [{ type: 'Page' as const, titre: 'Blog', url: '/blog/', texte: 'Mes articles', mots: 'billets articles écrire' }]
      : []),
    { type: 'Page', titre: 'Contact', url: '/contact/', texte: 'M’écrire un message', mots: 'écrire message mail e-mail email adresse joindre linkedin github' },
  ];

  const savoirs: Entree[] = competences.map((c) => ({
    type: c.genre,
    titre: c.nom,
    texte: '',
    url: `/competences/#${c.id}`,
    mots: c.mots,
    bilan: bilan(c),
  }));

  const projets: Entree[] = projectsOrdered.map((p) => ({
    type: 'Projet',
    titre: p.name,
    texte: p.pitch,
    url: hasDetailPage(p) ? `/projets/${p.slug}/` : '/projets/',
    mots: [p.type, ...p.tags, ...liees(`/projets/${p.slug}/`).flatMap((c) => [c.nom, c.mots])].join(' '),
    detail: [
      ...Object.values(p.service ?? {}),
      ...(p.results ?? []),
      ...[p.story ?? []].flat(),
      ...(p.underTheHood ?? []).map((u) => Object.values(u).join(' : ')),
    ].flatMap((t) => enPhrases(String(t))),
  }));

  const experiences: Entree[] = parcours.experiences.map((xp) => ({
    type: 'Expérience',
    titre: `${xp.role}, ${xp.company}`,
    texte: `${xp.start.year} → ${'end' in xp && xp.end ? (xp.end as { year: number }).year : 'aujourd’hui'}`,
    url: `/parcours/#${ancreExperience(xp)}`,
    detail: [
      ...[xp.summary].flat().flatMap(enPhrases),
      ...xp.highlights,
      `Compétences : ${noms(`/parcours/#${ancreExperience(xp)}`).join(', ')}`,
    ],
  }));

  const engagements: Entree[] = engagement.timeline.map((e) => ({
    type: 'Engagement',
    titre: e.title,
    texte: e.text,
    url: `/engagement-associatif/#${ancreEngagement(e)}`,
    mots: e.period,
    detail: [...(e.details ?? []), `Compétences : ${noms(`/engagement-associatif/#${ancreEngagement(e)}`).join(', ')}`],
  }));

  const articles: Entree[] = siteConfig.blogPublished
    ? (await getCollection('blog', ({ data }) => !data.draft)).map((post) => ({
        type: 'Article',
        titre: post.data.title,
        texte: post.data.description,
        url: `/blog/${post.id.replace(/\.md$/, '')}/`,
        mots: post.data.tags?.join(' '),
        detail: enPhrases(sansMarkdown(post.body ?? '')),
      }))
    : [];

  return new Response(JSON.stringify([...pages, ...savoirs, ...projets, ...experiences, ...engagements, ...articles]), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
