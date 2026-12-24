// Health Connect (Android), qui regroupe le téléphone et les montres connectées : lecture des pas et du poids,
// envoi du poids et des séances si la personne l'active.
import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';

import type { Enregistrement } from './envoi-sante';
import { decalerJour } from './suivi';

type HC = typeof import('react-native-health-connect');

// Chargé à la demande : le module natif n'existe pas sur le web.
function module(): HC | null {
  if (Platform.OS !== 'android') return null;
  try {
    return require('react-native-health-connect') as HC;
  } catch {
    return null;
  }
}

const NOTRE_APPLI = Constants.expoConfig?.android?.package;

export const LIEN_HEALTH_CONNECT = 'market://details?id=com.google.android.apps.healthdata';

export type EtatSante = 'indisponible' | 'a-installer' | 'pret';

export async function etatSante(): Promise<EtatSante> {
  const hc = module();
  if (!hc) return 'indisponible';
  try {
    const s = await hc.getSdkStatus();
    if (s === hc.SdkAvailabilityStatus.SDK_AVAILABLE) return 'pret';
    if (s === hc.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'a-installer';
    return 'indisponible';
  } catch {
    return 'indisponible';
  }
}

export function installerHealthConnect() {
  Linking.openURL(LIEN_HEALTH_CONNECT).catch(() =>
    Linking.openURL('https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata'),
  );
}

export function ouvrirReglagesSante() {
  module()?.openHealthConnectSettings();
}

/** Demande l'accès aux pas et au poids. Renvoie true si les pas sont autorisés. */
export async function connecterSante(): Promise<boolean> {
  const hc = module();
  if (!hc) return false;
  await hc.initialize();
  const accordees = await hc.requestPermission([
    { accessType: 'read', recordType: 'Steps' },
    { accessType: 'read', recordType: 'Weight' },
  ]);
  return accordees.some((p) => p.recordType === 'Steps');
}

const debutJour = (iso: string) => new Date(`${iso}T00:00:00`).toISOString();

/** Pas des `nbJours` derniers jours (jusqu'à aujourd'hui inclus), par date locale. */
export async function lirePas(aujourdhuiISO: string, nbJours = 7): Promise<Record<string, number>> {
  const hc = module();
  if (!hc) return {};
  await hc.initialize();
  const res: Record<string, number> = {};
  for (let i = nbJours - 1; i >= 0; i--) {
    const jour = decalerJour(aujourdhuiISO, -i);
    const fin = i === 0 ? new Date().toISOString() : debutJour(decalerJour(jour, 1));
    const r = await hc.aggregateRecord({ recordType: 'Steps', timeRangeFilter: { operator: 'between', startTime: debutJour(jour), endTime: fin } });
    res[jour] = r.COUNT_TOTAL ?? 0;
  }
  return res;
}

/** Dernière pesée de chaque jour enregistrée par une balance ou une autre appli (si l'accès au poids est donné). */
export async function lirePoids(aujourdhuiISO: string, nbJours = 14): Promise<{ date: string; poidsKg: number }[]> {
  const hc = module();
  if (!hc) return [];
  try {
    await hc.initialize();
    const { records } = await hc.readRecords('Weight', {
      timeRangeFilter: { operator: 'after', startTime: debutJour(decalerJour(aujourdhuiISO, -nbJours + 1)) },
    });
    const parJour: Record<string, { t: string; kg: number }> = {};
    for (const r of records) {
      // Nos propres envois ne reviennent pas : une pesée effacée dans l'appli réapparaîtrait.
      if (r.metadata?.dataOrigin === NOTRE_APPLI) continue;
      const d = new Date(r.time);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!parJour[iso] || r.time > parJour[iso].t) parJour[iso] = { t: r.time, kg: Math.round(r.weight.inKilograms * 10) / 10 };
    }
    return Object.entries(parJour).map(([date, v]) => ({ date, poidsKg: v.kg }));
  } catch {
    return []; // accès au poids refusé : ce n'est pas grave
  }
}

/** Demande le droit d'écrire le poids et les séances. Il faut les deux. */
export async function autoriserEnvoi(): Promise<boolean> {
  const hc = module();
  if (!hc) return false;
  await hc.initialize();
  await hc.requestPermission([
    { accessType: 'write', recordType: 'Weight' },
    { accessType: 'write', recordType: 'ExerciseSession' },
    // Pour voir les pesées d'une balance connectée, et ne pas les mettre en double.
    { accessType: 'read', recordType: 'Weight' },
  ]);
  return envoiAutorise();
}

export async function envoiAutorise(): Promise<boolean> {
  const hc = module();
  if (!hc) return false;
  await hc.initialize();
  const droits = await hc.getGrantedPermissions();
  return ['Weight', 'ExerciseSession'].every((t) => droits.some((p) => p.accessType === 'write' && p.recordType === t));
}

/** Envoie ces enregistrements. Même clé = remplacé, jamais en double. */
export async function envoyerSante(liste: Enregistrement[]): Promise<void> {
  const hc = module();
  if (!hc || !liste.length) return;
  await hc.initialize();
  const genres = {
    muscu: hc.ExerciseType.STRENGTH_TRAINING,
    cardio: hc.ExerciseType.HIGH_INTENSITY_INTERVAL_TRAINING,
    souplesse: hc.ExerciseType.STRETCHING,
    activite: hc.ExerciseType.OTHER_WORKOUT,
  };
  const activites: Record<string, number> = {
    Marche: hc.ExerciseType.WALKING, Course: hc.ExerciseType.RUNNING, Vélo: hc.ExerciseType.BIKING, Natation: hc.ExerciseType.SWIMMING_POOL,
    Foot: hc.ExerciseType.SOCCER, Basket: hc.ExerciseType.BASKETBALL, 'Tennis / padel': hc.ExerciseType.TENNIS, Randonnée: hc.ExerciseType.HIKING,
    Danse: hc.ExerciseType.DANCING, Boxe: hc.ExerciseType.BOXING, Yoga: hc.ExerciseType.YOGA,
  };
  const meta = (cle: string) => ({ clientRecordId: cle, clientRecordVersion: Date.now(), recordingMethod: hc.RecordingMethod.RECORDING_METHOD_MANUAL_ENTRY });
  const poids = liste.flatMap((e) =>
    e.type === 'poids' ? [{ recordType: 'Weight' as const, time: heurePesee(e.date), weight: { value: e.kg, unit: 'kilograms' as const }, metadata: meta(e.cle) }] : [],
  );
  const seances = liste.flatMap((e) =>
    e.type === 'seance'
      ? [{ recordType: 'ExerciseSession' as const, startTime: e.debut, endTime: e.fin, exerciseType: activites[e.titre] ?? genres[e.genre], title: e.titre, metadata: meta(e.cle) }]
      : [],
  );
  if (poids.length) await hc.insertRecords(poids);
  if (seances.length) await hc.insertRecords(seances);
}

/** 8 h le jour de la pesée, ou maintenant s'il n'est pas encore 8 h (Health Connect refuse le futur). */
const heurePesee = (date: string) => new Date(Math.min(Date.now() - 1000, new Date(`${date}T08:00:00`).getTime())).toISOString();

export async function retirerSante(cles: string[]): Promise<void> {
  const hc = module();
  if (!hc) return;
  await hc.initialize();
  const [poids, seances] = [cles.filter((c) => c.startsWith('poids-')), cles.filter((c) => c.startsWith('seance-'))];
  if (poids.length) await hc.deleteRecordsByUuids('Weight', [], poids);
  if (seances.length) await hc.deleteRecordsByUuids('ExerciseSession', [], seances);
}
