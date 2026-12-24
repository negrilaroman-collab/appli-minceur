// Envoie le poids et les séances vers Health Connect quand la personne l'a activé (Profil › Sur ton téléphone).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { Donnees } from '@/lib/donnees';
import { changementsSante, contenu, type Envoyes } from '@/lib/envoi-sante';
import { autoriserEnvoi, envoiAutorise, envoyerSante, etatSante, lirePoids, retirerSante } from '@/lib/sante';
import { aujourdhui, useStore } from '@/lib/store';
import { decalerJour } from '@/lib/suivi';

// À part des données de l'appli : c'est lié à ce téléphone, pas à la sauvegarde.
const CLE = 'appli-minceur/envoi-sante';
const JOURS = 30;

type Etat = { actif: boolean; envoyes: Envoyes };

const lire = async (): Promise<Etat> => {
  const brut = await AsyncStorage.getItem(CLE);
  return brut ? JSON.parse(brut) : { actif: false, envoyes: {} };
};
const ecrire = (e: Etat) => AsyncStorage.setItem(CLE, JSON.stringify(e));

export const envoiActif = async (): Promise<boolean> => (await lire()).actif;

// Un envoi à la fois : deux en même temps liraient la même liste « déjà envoyé ».
let file: Promise<unknown> = Promise.resolve();
const aLaSuite = <T,>(f: () => Promise<T>): Promise<T> => {
  const suite = file.then(f, f);
  file = suite.catch(() => {});
  return suite;
};

type AEnvoyer = Pick<Donnees, 'pesees' | 'journalSport'>;

async function envoyer(d: AEnvoyer): Promise<void> {
  const etat = await lire();
  if (!etat.actif || !(await envoiAutorise())) return;
  const jour = aujourdhui();
  const pris = new Set((await lirePoids(jour, JOURS)).map((p) => p.date));
  const { ajouter, retirer } = changementsSante(d, etat.envoyes, decalerJour(jour, -JOURS + 1), pris);
  if (!ajouter.length && !retirer.length) return;
  await envoyerSante(ajouter);
  await retirerSante(retirer);
  const envoyes = { ...etat.envoyes, ...Object.fromEntries(ajouter.map((e) => [e.cle, contenu(e)])) };
  for (const c of retirer) delete envoyes[c];
  await ecrire({ actif: true, envoyes });
}

/** Active l'envoi et envoie les 30 derniers jours. */
export async function activerEnvoi(d: AEnvoyer): Promise<'ok' | 'refuse' | 'indisponible'> {
  if ((await etatSante()) !== 'pret') return 'indisponible';
  if (!(await autoriserEnvoi())) return 'refuse';
  await aLaSuite(async () => {
    await ecrire({ ...(await lire()), actif: true });
    await envoyer(d);
  });
  return 'ok';
}

/** Arrête l'envoi. Ce qui est déjà dans Health Connect y reste. */
export const arreterEnvoi = () => aLaSuite(async () => ecrire({ ...(await lire()), actif: false }));

export function SynchroSante() {
  const { pret, pesees, journalSport } = useStore();
  useEffect(() => {
    if (!pret || Platform.OS !== 'android') return;
    const t = setTimeout(() => aLaSuite(() => envoyer({ pesees, journalSport })).catch(() => {}), 3000);
    return () => clearTimeout(t);
  }, [pret, pesees, journalSport]);
  return null;
}
