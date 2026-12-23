// État de l'appli (profil, repas, pesées), sauvegardé sur le téléphone.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { fusionnerCode, type CodeDefi } from './defi';
import { DONNEES_VIDES, type BilanEnregistre, type ChargeExo, type Donnees, type Pesee, type ProfilComplet, type Repas } from './donnees';
import { ajouterMesure, type TourTaille } from './seance-guidee';

export type { BilanEnregistre, ChargeExo, Donnees, Pesee, ProfilComplet, Repas } from './donnees';

interface Store extends Donnees {
  pret: boolean;
  enregistrerProfil: (p: ProfilComplet) => void;
  /** Ajoute un repas et renvoie son identifiant (pour pouvoir annuler). */
  ajouterRepas: (r: Omit<Repas, 'id'>) => string;
  supprimerRepas: (id: string) => void;
  modifierRepas: (id: string, changements: Partial<Omit<Repas, 'id'>>) => void;
  ajouterPesee: (p: Pesee) => void;
  supprimerPesee: (date: string) => void;
  ajouterTourTaille: (m: TourTaille) => void;
  supprimerTourTaille: (date: string) => void;
  noterCharge: (exercice: string, c: ChargeExo) => void;
  enregistrerBilan: (b: BilanEnregistre) => void;
  basculerSeance: (cle: string) => void;
  ajouterEau: (date: string, ml: number) => void;
  enregistrerPas: (pas: Record<string, number>) => void;
  definirSanteConnectee: (v: boolean) => void;
  /** Ajoute les pesées venues d'une balance connectée, sans écraser celles notées à la main. */
  importerPesees: (p: Pesee[]) => void;
  /** Remplace toutes les données par celles d'une sauvegarde (déjà vérifiée). */
  restaurer: (d: Donnees) => void;
  /** Note la date de la dernière sauvegarde exportée. */
  noterSauvegarde: (date: string) => void;
  /** Enregistre le code de score d'un ami (défi). */
  ajouterCodeAmi: (c: CodeDefi) => void;
  retirerAmi: (prenom: string) => void;
}

export const cleSeance = (debutProgramme: string, semaine: number, seance: number) => `${debutProgramme}:${semaine}:${seance}`;

const CLE = 'appli-minceur/v1';
const Ctx = createContext<Store | null>(null);

export function aujourdhui(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const jj = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${jj}`;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [donnees, setDonnees] = useState<Donnees>(DONNEES_VIDES);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(CLE)
      .then((brut) => {
        if (brut) setDonnees({ ...DONNEES_VIDES, ...JSON.parse(brut) });
      })
      .catch(() => {})
      .finally(() => setPret(true));
  }, []);

  useEffect(() => {
    if (pret) AsyncStorage.setItem(CLE, JSON.stringify(donnees)).catch(() => {});
  }, [donnees, pret]);

  const store = useMemo<Store>(
    () => ({
      ...donnees,
      pret,
      enregistrerProfil: (profil) => setDonnees((d) => ({ ...d, profil })),
      ajouterRepas: (r) => {
        const id = `${Date.now()}-${Math.random()}`;
        setDonnees((d) => ({ ...d, repas: [...d.repas, { ...r, id }] }));
        return id;
      },
      supprimerRepas: (id) => setDonnees((d) => ({ ...d, repas: d.repas.filter((r) => r.id !== id) })),
      modifierRepas: (id, changements) =>
        setDonnees((d) => ({ ...d, repas: d.repas.map((r) => (r.id === id ? { ...r, ...changements } : r)) })),
      // Le poids du profil suit toujours la pesée la plus récente (une pesée notée pour hier ne l'écrase pas).
      ajouterPesee: (p) =>
        setDonnees((d) => {
          const pesees = [...d.pesees.filter((x) => x.date !== p.date), p].sort((a, b) => a.date.localeCompare(b.date));
          return { ...d, pesees, profil: d.profil ? { ...d.profil, poidsKg: pesees[pesees.length - 1].poidsKg } : d.profil };
        }),
      supprimerPesee: (date) =>
        setDonnees((d) => {
          const pesees = d.pesees.filter((x) => x.date !== date);
          const derniere = pesees[pesees.length - 1];
          return { ...d, pesees, profil: d.profil && derniere ? { ...d.profil, poidsKg: derniere.poidsKg } : d.profil };
        }),
      ajouterTourTaille: (m) => setDonnees((d) => ({ ...d, tourTaille: ajouterMesure(d.tourTaille ?? [], m) })),
      supprimerTourTaille: (date) => setDonnees((d) => ({ ...d, tourTaille: (d.tourTaille ?? []).filter((m) => m.date !== date) })),
      noterCharge: (exercice, c) => setDonnees((d) => ({ ...d, charges: { ...(d.charges ?? {}), [exercice]: c } })),
      enregistrerBilan: (b) =>
        setDonnees((d) => ({
          ...d,
          bilans: [...d.bilans, b],
          profil: d.profil ? { ...d.profil, ajustementKcal: (d.profil.ajustementKcal ?? 0) + (b.kcalApres - b.kcalAvant) } : d.profil,
        })),
      ajouterEau: (date, ml) => setDonnees((d) => ({ ...d, eauMl: { ...d.eauMl, [date]: Math.max(0, (d.eauMl[date] ?? 0) + ml) } })),
      enregistrerPas: (pas) => setDonnees((d) => ({ ...d, pas: { ...d.pas, ...pas } })),
      definirSanteConnectee: (v) => setDonnees((d) => ({ ...d, santeConnectee: v })),
      importerPesees: (liste) =>
        setDonnees((d) => {
          const nouvelles = liste.filter((p) => !d.pesees.some((x) => x.date === p.date));
          if (!nouvelles.length) return d;
          const pesees = [...d.pesees, ...nouvelles].sort((a, b) => a.date.localeCompare(b.date));
          const derniere = pesees[pesees.length - 1];
          return { ...d, pesees, profil: d.profil ? { ...d.profil, poidsKg: derniere.poidsKg } : d.profil };
        }),
      restaurer: (nouvelles) => setDonnees({ ...DONNEES_VIDES, ...nouvelles }),
      noterSauvegarde: (date) => setDonnees((d) => ({ ...d, derniereSauvegarde: date })),
      ajouterCodeAmi: (c) => setDonnees((d) => ({ ...d, amisDefi: fusionnerCode(d.amisDefi ?? {}, c) })),
      retirerAmi: (prenom) =>
        setDonnees((d) => {
          const amis = { ...(d.amisDefi ?? {}) };
          delete amis[prenom];
          return { ...d, amisDefi: amis };
        }),
      basculerSeance: (cle) =>
        setDonnees((d) => ({
          ...d,
          seancesFaites: d.seancesFaites.includes(cle) ? d.seancesFaites.filter((c) => c !== cle) : [...d.seancesFaites, cle],
        })),
    }),
    [donnees, pret],
  );

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore doit être utilisé dans StoreProvider');
  return s;
}
