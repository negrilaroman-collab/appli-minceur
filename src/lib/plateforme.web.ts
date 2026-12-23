// Version iPhone (web) : remplace ce que react-native-web ne fait pas.
import { Alert, Share, type AlertButton } from 'react-native';

import { Colors } from '@/constants/theme';

const C = Colors.dark;

export function preparerPlateforme(): void {
  // Sur le web, Alert.alert ne fait rien : tous les messages et confirmations de l'appli seraient muets.
  Alert.alert = (titre, message, boutons) => afficherDialogue(titre ?? '', message ?? undefined, boutons);

  // Fermer le menu Partager n'est pas une erreur (Android ne la signale pas non plus).
  const partager = Share.share.bind(Share);
  Share.share = async (contenu, options) => {
    try {
      return await partager(contenu, options);
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return { action: Share.dismissedAction, activityType: undefined };
      throw e;
    }
  };

  // Demande à Safari de ne pas effacer les données quand le téléphone manque de place.
  navigator.storage?.persist?.().catch(() => {});
}

/** Fenêtre dessinée directement dans la page, pour passer aussi au-dessus des écrans en plein écran. */
function afficherDialogue(titre: string, message?: string, boutons?: AlertButton[]): void {
  const avant = document.activeElement as HTMLElement | null;
  const voile = document.createElement('div');
  voile.style.cssText =
    'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.6);font-family:system-ui,-apple-system,sans-serif';
  const boite = document.createElement('div');
  boite.setAttribute('role', 'alertdialog');
  boite.setAttribute('aria-modal', 'true');
  boite.setAttribute('aria-label', titre);
  boite.style.cssText = `width:100%;max-width:340px;max-height:80%;overflow:auto;box-sizing:border-box;padding:20px;border-radius:20px;border:1px solid ${C.bordure};background:${C.backgroundElement};color:${C.text}`;

  const paragraphe = (texte: string, style: string) => {
    const p = document.createElement('p');
    p.textContent = texte;
    p.style.cssText = style;
    boite.appendChild(p);
  };
  paragraphe(titre, 'margin:0 0 8px;font-size:18px;font-weight:800');
  if (message) paragraphe(message, `margin:0 0 8px;font-size:15px;line-height:1.45;white-space:pre-line;color:${C.textSecondary}`);

  const fermer = () => {
    document.removeEventListener('keydown', surTouche, true);
    voile.remove();
    avant?.focus?.({ preventScroll: true });
  };
  const liste: AlertButton[] = boutons?.length ? boutons : [{ text: 'OK' }];
  const annuler = liste.find((b) => b.style === 'cancel');
  const surTouche = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    fermer();
    annuler?.onPress?.();
  };
  document.addEventListener('keydown', surTouche, true);

  // « Annuler » toujours en dernier, comme sur iPhone.
  for (const b of [...liste.filter((x) => x !== annuler), ...(annuler ? [annuler] : [])]) {
    const discret = b.style === 'cancel' || b.style === 'destructive';
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.textContent = b.text ?? 'OK';
    bouton.style.cssText = `display:block;width:100%;min-height:48px;margin-top:10px;padding:12px;border:0;border-radius:14px;font:800 16px system-ui,-apple-system,sans-serif;cursor:pointer;background:${discret ? C.backgroundSelected : C.accent};color:${b.style === 'destructive' ? C.danger : discret ? C.text : C.accentText}`;
    bouton.onclick = () => {
      fermer();
      b.onPress?.();
    };
    boite.appendChild(bouton);
  }
  voile.appendChild(boite);
  document.body.appendChild(voile);
  boite.querySelector('button')?.focus({ preventScroll: true });
}
