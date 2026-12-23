// L'appli web tourne-t-elle sur un iPhone, et depuis l'écran d'accueil ?

/** iPad récents : ils se font passer pour un Mac, mais avec un écran tactile. */
export const estAppareilApple = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export const estInstallee = (): boolean =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;
