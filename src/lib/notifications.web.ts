// Une appli web ne peut pas programmer de rappels à une heure précise sans serveur : rien à faire ici.
import type { RappelPrevu } from './rappels';

export const RAPPELS_POSSIBLES = false;
export const rappelsAutorises = async (): Promise<boolean> => false;
export const demanderAutorisation = async (): Promise<boolean> => false;
export const programmerRappels = async (_liste: RappelPrevu[]): Promise<void> => {};
export const essayerRappel = async (): Promise<void> => {};
export const suivreRappelsTouches = (_ouvrir: (page: string) => void) => () => {};
