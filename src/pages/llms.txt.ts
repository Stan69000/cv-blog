import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import siteConfig from '../data/site.json';
import socialConfig from '../data/social.json';
import cvConfig from '../data/cv.json';
import { hasDetailPage, projectsOrdered } from '../data/projects';
import { autresSites } from '../data/autres-sites';
import { fillDurationText } from '../data/durations';

const ligne = (titre: string, url: string, description?: string) =>
  `- [${titre}](${url})${description ? `: ${description}` : ''}`;

export const GET: APIRoute = async ({ site }) => {
  const base = site ?? new URL(siteConfig.url);
  const url = (path: string) => new URL(path, base).toString();

  const currentJob = cvConfig.experiences.find((experience) => !experience.end);
  const presentation = [
    `${siteConfig.author}, ${cvConfig.meta.subtitle}${currentJob ? ` chez ${currentJob.company}` : ''}, basé à ${cvConfig.meta.location}.`,
    "Président fondateur de l'association Le Singe du Numérique et trésorier adjoint de RVAz, web TV associative du Val d'Azergues.",
  ].join(' ');

  const pages = [
    ligne('Parcours professionnel', url('/parcours/'), 'expériences, périmètre actuel et environnement de travail'),
    ligne('Compétences', url('/competences/'), 'chaque compétence et technologie, reliée aux expériences, projets et associations où elle a servi'),
    ligne('CV', url('/cv/'), fillDurationText(cvConfig.meta.description)),
    ligne('Projets', url('/projets/'), 'plateformes web, applications, outils open source et sites'),
    ligne('Engagement associatif', url('/engagement-associatif/'), 'bénévolat et associations, des Scouts de France au Singe du Numérique'),
    ...(siteConfig.blogPublished ? [ligne('Blog', url('/blog/'))] : []),
    ligne('Contact', url('/contact/'), 'par formulaire ou LinkedIn'),
  ];

  const projets = projectsOrdered
    .filter((project) => hasDetailPage(project) || (project.url && new URL(project.url).host !== base.host))
    .map((project) =>
      ligne(
        project.name,
        hasDetailPage(project) ? url(`/projets/${project.slug}/`) : (project.url as string),
        project.pitch,
      ),
    );

  const articles = siteConfig.blogPublished
    ? (await getCollection('blog', ({ data }) => !data.draft))
        .sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime())
        .map((post) => ligne(post.data.title, url(`/blog/${post.id.replace(/\.md$/, '')}/`), post.data.description))
    : [];

  const sites = [
    ...autresSites.map((s) => ligne(s.name, s.url, s.resume)),
    ligne('RVAz', 'https://rvaz.fr/', "web TV associative du Val d'Azergues, dont Stan Bouchet a conçu le site en tant que bénévole"),
  ];

  const profils = [
    socialConfig.linkedin && ligne('LinkedIn', socialConfig.linkedin),
    socialConfig.github && ligne('GitHub', socialConfig.github),
  ].filter(Boolean);

  const sections: [string, string[]][] = [
    ['Pages', pages],
    ['Projets', projets],
    ['Blog', articles],
    ['Mes autres sites', sites],
    ['Profils', profils as string[]],
  ];

  const body = [
    `# ${siteConfig.title}`,
    '',
    `> ${siteConfig.description}`,
    '',
    presentation,
    ...sections
      .filter(([, items]) => items.length > 0)
      .flatMap(([titre, items]) => ['', `## ${titre}`, '', ...items]),
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
