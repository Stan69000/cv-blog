// Vidéos muettes de public/teasers/<slug>.mp4. La couleur est celle du fond de
// la vidéo : elle comble les bords quand la vignette n'est pas au format 16:10.
const backgrounds: Record<string, string> = {
  cortex: '#0a0a0b',
  'le-signal-clair': '#14110f',
  'studio-stan': '#0b0d14',
  'rgaa-audit': '#0b1120',
  'atelier-du-photographe': '#1a1820',
  quizeo: '#7a0f52',
  'astro-a11y': '#0b1718',
  'le-singe-du-numerique': '#0b1120',
  'stan-bouchet-eu': '#171512',
  rvaz: '#1b1310',
  'natur-au-feminin': '#14231d',
  'google-workspace-rvaz': '#0f1524',
  'stan-bouchet-com': '#0c0a09',
  tablee: '#12201a',
  'royaume-de-victoria': '#2a1c5e',
  'loisir-famille': '#0d1426',
  'bar-radar': '#0f1117',
};

export const getTeaser = (slug: string) =>
  backgrounds[slug] ? { src: `/teasers/${slug}.mp4`, background: backgrounds[slug] } : null;
