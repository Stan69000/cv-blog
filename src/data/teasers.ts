// Vidéos muettes de public/teasers/<slug>.mp4. La couleur est celle du fond de
// la vidéo : elle comble les bords quand la vignette n'est pas au format 16:10.
const backgrounds: Record<string, string> = {
  cortex: '#0a0a0b',
  'le-signal-clair': '#14110f',
  'studio-stan': '#0b0d14',
  'rgaa-audit': '#f3faf9',
  'atelier-du-photographe': '#1a1820',
  quizeo: '#7a0f52',
  'astro-a11y': '#f3faf9',
  'le-singe-du-numerique': '#ffffff',
  'stan-bouchet-eu': '#171512',
  rvaz: '#f7f1e3',
  'natur-au-feminin': '#14231d',
  'google-workspace-rvaz': '#f4f7fd',
  'stan-bouchet-com': '#fafaf9',
  tablee: '#e2efdd',
  'royaume-de-victoria': '#2a1c5e',
  'loisir-famille': '#cfe0fb',
  'bar-radar': '#0f1117',
};

export const getTeaser = (slug: string) =>
  backgrounds[slug] ? { src: `/teasers/${slug}.mp4`, background: backgrounds[slug] } : null;
