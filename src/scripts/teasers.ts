const CHOIX = 'projets-teasers';

const lireChoix = () => {
  try {
    return localStorage.getItem(CHOIX);
  } catch {
    return null;
  }
};

/**
 * Un seul teaser joue à la fois : celui de la carte survolée, sinon celui de la
 * carte la plus proche du centre de l'écran. À distance égale (une même
 * rangée), les vidéos sans `loop` passent l'une après l'autre.
 * Renvoie la fonction à appeler quand la liste affichée change.
 */
export function demarrerTeasers(liste: Iterable<HTMLElement>): () => void {
  const teaserDe = (carte: HTMLElement) => carte.querySelector<HTMLVideoElement>('video[data-teaser]');
  const cartes = [...liste].filter(teaserDe);
  const bouton = document.querySelector<HTMLButtonElement>('.teaser-toggle');
  const survolPossible = window.matchMedia('(hover: hover)').matches;
  const moinsDeMouvement = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const economie = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

  let actif = (lireChoix() ?? (moinsDeMouvement || economie ? 'off' : 'on')) === 'on';
  let survolee: HTMLElement | null = null;
  let enCours: HTMLVideoElement | null = null;
  let tour = 0;
  let minuterie: number | undefined;

  function jouer(video: HTMLVideoElement | null) {
    if (video === enCours) return;
    if (enCours) {
      enCours.pause();
      delete enCours.dataset.playing;
    }
    enCours = video;
    if (!video) return;
    video.currentTime = 0;
    video
      .play()
      .then(() => {
        if (enCours === video) video.dataset.playing = '';
      })
      .catch(() => {
        if (enCours === video) enCours = null;
      });
  }

  function auCentre(): HTMLElement | null {
    const milieu = window.innerHeight / 2;
    const visibles = cartes.flatMap((carte) => {
      const cadre = teaserDe(carte)!.getBoundingClientRect();
      const vu = Math.min(cadre.bottom, window.innerHeight) - Math.max(cadre.top, 0);
      if (!cadre.height || vu < Math.min(cadre.height, window.innerHeight) * 0.6) return [];
      return [{ carte, distance: Math.abs((cadre.top + cadre.bottom) / 2 - milieu) }];
    });
    const minimum = Math.min(...visibles.map((v) => v.distance));
    const rangee = visibles.filter((v) => v.distance <= minimum + 1);
    return rangee.length ? rangee[tour % rangee.length].carte : null;
  }

  function choisir() {
    const carte = actif && !document.hidden ? (survolee ?? auCentre()) : null;
    jouer(carte && teaserDe(carte));
  }

  function programmer() {
    window.clearTimeout(minuterie);
    minuterie = window.setTimeout(choisir, 180);
  }

  const viser = (carte: HTMLElement | null) => () => {
    survolee = carte;
    programmer();
  };

  cartes.forEach((carte) => {
    if (survolPossible) {
      carte.addEventListener('mouseenter', viser(carte));
      carte.addEventListener('mouseleave', viser(null));
    }
    carte.addEventListener('focusin', viser(carte));
    carte.addEventListener('focusout', viser(null));
    teaserDe(carte)!.addEventListener('ended', () => {
      tour += 1;
      jouer(null);
      programmer();
    });
  });

  if (bouton) {
    bouton.hidden = false;
    bouton.setAttribute('aria-pressed', String(actif));
    bouton.addEventListener('click', () => {
      actif = !actif;
      bouton.setAttribute('aria-pressed', String(actif));
      try {
        localStorage.setItem(CHOIX, actif ? 'on' : 'off');
      } catch {}
      choisir();
    });
  }

  window.addEventListener('scroll', programmer, { passive: true });
  window.addEventListener('resize', programmer);
  document.addEventListener('visibilitychange', choisir);
  programmer();

  return programmer;
}
