// Version iPhone (web) : les nouveautés sont téléchargées en arrière-plan par le « service worker »
// (web/sw.js), puis appliquées d'un coup, au choix de la personne ou au prochain démarrage.
import { useEffect, useState } from 'react';

import { Bouton, C, Carte, Texte } from '@/components/ui';

export function BandeauMiseAJour() {
  return null;
}

export function BandeauNouveautes() {
  const [enAttente, setEnAttente] = useState<ServiceWorker | null>(null);
  const [cache, setCache] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let fini = false;
    let reg: ServiceWorkerRegistration | undefined;
    const noter = () => {
      // Sans « controller », c'est la toute première installation : rien à annoncer.
      if (!fini && reg?.waiting && navigator.serviceWorker.controller) setEnAttente(reg.waiting);
    };
    const suivre = () => reg?.installing?.addEventListener('statechange', noter);
    // iOS garde l'appli ouverte des jours : on revérifie à chaque retour.
    const auRetour = () => {
      if (document.visibilityState === 'visible') reg?.update().catch(() => {});
    };
    navigator.serviceWorker.getRegistration().then((r) => {
      if (fini || !r) return;
      reg = r;
      noter();
      suivre();
      r.addEventListener('updatefound', suivre);
    });
    document.addEventListener('visibilitychange', auRetour);
    return () => {
      fini = true;
      reg?.removeEventListener('updatefound', suivre);
      document.removeEventListener('visibilitychange', auRetour);
    };
  }, []);

  if (!enAttente || cache) return null;
  const appliquer = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    enAttente.postMessage('appliquer');
  };
  return (
    <Carte accent={C.accent}>
      <Texte type="gras">Nouveautés prêtes ✨</Texte>
      <Texte type="petit">
        L’appli vient de recevoir des améliorations. Appuie sur « Appliquer » : elle redémarre en 2 secondes. Tes données sont gardées.
      </Texte>
      <Bouton titre="Appliquer" onPress={appliquer} />
      <Bouton titre="Plus tard" secondaire onPress={() => setCache(true)} />
    </Carte>
  );
}
