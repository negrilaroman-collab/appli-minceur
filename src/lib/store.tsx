// État de l'appli (profil, repas, pesées), sauvegardé sur le téléphone.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { DonneesIllisibles } from '@/components/donnees-illisibles';
import type { BlocAccueil } from './accueil';
import { fusionnerCode, type CodeDefi } from './defi';
import { DONNEES_VIDES, type BilanEnregistre, type ChargeExo, type Donnees, type Pesee, type ProfilComplet, type Repas } from './donnees';
import type { CoachPerso } from './coach-perso';
import type { CircuitPerso } from './circuits';
import { chargerDonnees } from './lecture-donnees';
import { ajouterPointCharge, type SeanceNotee } from './journal-sport';
import { CLE_DONNEES, dateLocale } from './jour';
import type { Zone } from './progres';
import type { Gene } from './genes';
import { ajouterReps, type PointReps } from './reps';
import { rappelsParDefaut, type CleRappel, type Rappel } from './rappels';
import { garderProduit, type ProduitGarde } from './produit';
import { enregistrerRecette, type Recette } from './recettes';
import { basculerFavori, garderResto, type RepasFavori } from './repas-rapides';
import { semaineRythme, type ReglageRepos, type Semaine } from './training';
import { ajouterMesure, type TourTaille } from './seance-guidee';

export type { BilanEnregistre, ChargeExo, Donnees, Pesee, ProfilComplet, Repas } from './donnees';

interface Store extends Donnees {
  pret: boolean;
  /**
   * Date du téléphone (YYYY-MM-DD), mise à jour au retour dans l'appli et à minuit. À utiliser dans l'affichage :
   * `aujourdhui()` appelé pendant le rendu est gardé en mémoire par le React Compiler, donc figé au premier jour.
   */
  jour: string;
  /** Heure (0 à 23) au dernier retour dans l'appli : `new Date()` pendant le rendu resterait figé, comme la date. */
  heure: number;
  enregistrerProfil: (p: ProfilComplet) => void;
  /** Masque la liste « Pour bien démarrer ». */
  finirDemarrage: () => void;
  /** Ajoute un repas et renvoie son identifiant (pour pouvoir annuler). */
  ajouterRepas: (r: Omit<Repas, 'id'>) => string;
  supprimerRepas: (id: string) => void;
  /** Remet un repas supprimé, à l'identique. */
  remettreRepas: (r: Repas) => void;
  modifierRepas: (id: string, changements: Partial<Omit<Repas, 'id'>>) => void;
  ajouterPesee: (p: Pesee) => void;
  supprimerPesee: (date: string) => void;
  ajouterTourTaille: (m: TourTaille) => void;
  supprimerTourTaille: (date: string) => void;
  ajouterMensuration: (zone: Zone, m: TourTaille) => void;
  supprimerMensuration: (zone: Zone, date: string) => void;
  noterCharge: (exercice: string, c: ChargeExo) => void;
  /** Note la meilleure série d'un exercice sans charge. */
  noterReps: (exercice: string, p: PointReps) => void;
  enregistrerBilan: (b: BilanEnregistre) => void;
  /** Coche (et note dans le journal) ou décoche une séance du programme. */
  basculerSeance: (cle: string, notee: Omit<SeanceNotee, 'id' | 'cle'>) => void;
  /** Ajoute une séance ou une activité au journal de sport. */
  noterSeance: (s: Omit<SeanceNotee, 'id'>) => void;
  /** Retire une ligne du journal (et décoche la séance du programme liée). */
  supprimerSeanceNotee: (id: string) => void;
  /** Remplace un exercice du programme ; `null` remet celui d'origine. */
  remplacerExercice: (prevu: string, choisi: string | null) => void;
  /** Place l'utilisateur à une semaine du programme en cours. */
  choisirSemaine: (numero: number) => void;
  enregistrerCircuit: (c: Omit<CircuitPerso, 'id'>) => void;
  supprimerCircuit: (id: string) => void;
  definirEchauffement: (actif: boolean) => void;
  /** Ajoute ou retire une zone qui fait mal. */
  basculerGene: (g: Gene) => void;
  definirRepos: (r: ReglageRepos) => void;
  /** Voix qui annonce les exercices pendant une séance. */
  definirVoix: (active: boolean) => void;
  /** Ajoute un repas aux favoris, ou l'en retire. */
  basculerFavori: (r: RepasFavori) => void;
  noterProduit: (g: ProduitGarde) => void;
  noterResto: (lieu: string) => void;
  /** Ajoute une recette maison, ou remplace celle qui a le même `id`. */
  enregistrerRecette: (r: Omit<Recette, 'id'> & { id?: string }) => void;
  supprimerRecette: (id: string) => void;
  definirRappel: (cle: CleRappel, r: Rappel) => void;
  /** Change ce que le coach garde (ton, souvenirs, réponses et recettes gardées). */
  modifierCoach: (f: (c: CoachPerso) => Partial<CoachPerso>) => void;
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
  /** Affiche ou masque un bloc de l'accueil. */
  basculerBlocAccueil: (bloc: BlocAccueil) => void;
}

export const cleSeance = (debutProgramme: string, semaine: number, seance: number) => `${debutProgramme}:${semaine}:${seance}`;

const Ctx = createContext<Store | null>(null);

/** Semaine de sport en cours, au rythme de l'utilisateur (même calcul pour l'accueil et la page Sport). */
export function semaineEnCours(d: Pick<Donnees, 'profil' | 'seancesFaites' | 'semaineSport'>, programme: Semaine[]): number {
  const debut = d.profil?.debutProgramme ?? '';
  const minimum = d.semaineSport?.debut === debut ? d.semaineSport.numero : 1;
  return semaineRythme(programme, (n, i) => d.seancesFaites.includes(cleSeance(debut, n, i)), minimum);
}

const nouvelId = () => `${Date.now()}-${Math.random()}`;

export const aujourdhui = (): string => dateLocale();

export function StoreProvider({ children }: { children: ReactNode }) {
  const [donnees, setDonnees] = useState<Donnees>(DONNEES_VIDES);
  const [pret, setPret] = useState(false);
  const [probleme, setProbleme] = useState<'illisible' | 'abime' | null>(null);
  const [essai, setEssai] = useState(0);
  const [jour, setJour] = useState(dateLocale);
  const [heure, setHeure] = useState(() => new Date().getHours());

  useEffect(() => {
    let annule = false;
    chargerDonnees(AsyncStorage, CLE_DONNEES).then((r) => {
      if (annule) return;
      if (r.etat === 'ok') {
        setDonnees(r.donnees);
        setProbleme(null);
        setPret(true);
      } else setProbleme(r.etat); // `pret` reste faux : rien n'est réenregistré par-dessus
    });
    return () => {
      annule = true;
    };
  }, [essai]);

  // Le jour change pendant que l'appli dort en arrière-plan, ou sous les yeux de la personne à minuit.
  useEffect(() => {
    const verifier = () => setJour(dateLocale());
    const abo = AppState.addEventListener('change', (e) => {
      if (e !== 'active') return;
      verifier();
      setHeure(new Date().getHours());
    });
    const minuteur = setInterval(verifier, 30_000);
    return () => {
      abo.remove();
      clearInterval(minuteur);
    };
  }, []);

  useEffect(() => {
    if (pret) AsyncStorage.setItem(CLE_DONNEES, JSON.stringify(donnees)).catch(() => {});
  }, [donnees, pret]);

  const store = useMemo<Store>(
    () => ({
      ...donnees,
      pret,
      jour,
      heure,
      enregistrerProfil: (profil) => setDonnees((d) => ({ ...d, profil, demarrage: d.profil ? d.demarrage : true })),
      finirDemarrage: () => setDonnees((d) => ({ ...d, demarrage: undefined })),
      ajouterRepas: (r) => {
        const id = nouvelId();
        setDonnees((d) => ({ ...d, repas: [...d.repas, { ...r, id }] }));
        return id;
      },
      supprimerRepas: (id) => setDonnees((d) => ({ ...d, repas: d.repas.filter((r) => r.id !== id) })),
      remettreRepas: (r) => setDonnees((d) => (d.repas.some((x) => x.id === r.id) ? d : { ...d, repas: [...d.repas, r] })),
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
      ajouterMensuration: (zone, m) =>
        setDonnees((d) => ({ ...d, mensurations: { ...d.mensurations, [zone]: ajouterMesure(d.mensurations?.[zone] ?? [], m) } })),
      supprimerMensuration: (zone, date) =>
        setDonnees((d) => ({ ...d, mensurations: { ...d.mensurations, [zone]: (d.mensurations?.[zone] ?? []).filter((m) => m.date !== date) } })),
      noterCharge: (exercice, c) =>
        setDonnees((d) => {
          // L'historique commence avec la charge déjà connue, notée avant qu'il existe.
          const avant = d.charges?.[exercice];
          const liste = d.historiqueCharges?.[exercice] ?? (avant ? [{ date: avant.date, kg: avant.kg }] : []);
          return {
            ...d,
            charges: { ...(d.charges ?? {}), [exercice]: c },
            historiqueCharges: { ...(d.historiqueCharges ?? {}), [exercice]: ajouterPointCharge(liste, { date: c.date, kg: c.kg }) },
          };
        }),
      noterReps: (exercice, p) =>
        setDonnees((d) => ({ ...d, historiqueReps: { ...d.historiqueReps, [exercice]: ajouterReps(d.historiqueReps?.[exercice] ?? [], p) } })),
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
      basculerBlocAccueil: (bloc) =>
        setDonnees((d) => {
          const masques = d.accueilMasque ?? [];
          return { ...d, accueilMasque: masques.includes(bloc) ? masques.filter((b) => b !== bloc) : [...masques, bloc] };
        }),
      basculerSeance: (cle, notee) => {
        const id = nouvelId();
        setDonnees((d) => {
          const journal = d.journalSport ?? [];
          return d.seancesFaites.includes(cle)
            ? { ...d, seancesFaites: d.seancesFaites.filter((c) => c !== cle), journalSport: journal.filter((s) => s.cle !== cle) }
            : { ...d, seancesFaites: [...d.seancesFaites, cle], journalSport: [...journal, { ...notee, id, cle }] };
        });
      },
      noterSeance: (s) => {
        const id = nouvelId();
        setDonnees((d) => ({ ...d, journalSport: [...(d.journalSport ?? []), { ...s, id }] }));
      },
      supprimerSeanceNotee: (id) =>
        setDonnees((d) => {
          const cle = d.journalSport?.find((s) => s.id === id)?.cle;
          return { ...d, journalSport: (d.journalSport ?? []).filter((s) => s.id !== id), seancesFaites: cle ? d.seancesFaites.filter((c) => c !== cle) : d.seancesFaites };
        }),
      remplacerExercice: (prevu, choisi) =>
        setDonnees((d) => {
          const remplacements = { ...(d.remplacements ?? {}) };
          if (choisi) remplacements[prevu] = choisi;
          else delete remplacements[prevu];
          return { ...d, remplacements };
        }),
      choisirSemaine: (numero) => setDonnees((d) => (d.profil ? { ...d, semaineSport: { debut: d.profil.debutProgramme, numero } } : d)),
      enregistrerCircuit: (c) => {
        const id = nouvelId();
        setDonnees((d) => ({ ...d, circuitsPerso: [...(d.circuitsPerso ?? []), { ...c, id }] }));
      },
      supprimerCircuit: (id) => setDonnees((d) => ({ ...d, circuitsPerso: (d.circuitsPerso ?? []).filter((c) => c.id !== id) })),
      definirEchauffement: (actif) => setDonnees((d) => ({ ...d, sansEchauffement: !actif })),
      basculerGene: (g) => setDonnees((d) => ({ ...d, genes: d.genes?.includes(g) ? d.genes.filter((x) => x !== g) : [...(d.genes ?? []), g] })),
      definirRepos: (reposSport) => setDonnees((d) => ({ ...d, reposSport })),
      definirVoix: (voixSport) => setDonnees((d) => ({ ...d, voixSport })),
      basculerFavori: (r) => setDonnees((d) => ({ ...d, favoris: basculerFavori(d.favoris ?? [], r) })),
      noterProduit: (g) => setDonnees((d) => ({ ...d, produitsScannes: garderProduit(d.produitsScannes ?? [], g) })),
      noterResto: (lieu) => setDonnees((d) => ({ ...d, restos: garderResto(d.restos ?? [], lieu) })),
      enregistrerRecette: (r) => {
        const recette = { ...r, id: r.id ?? nouvelId() };
        setDonnees((d) => ({ ...d, recettesMaison: enregistrerRecette(d.recettesMaison ?? [], recette) }));
      },
      supprimerRecette: (id) => setDonnees((d) => ({ ...d, recettesMaison: (d.recettesMaison ?? []).filter((r) => r.id !== id) })),
      modifierCoach: (f) => setDonnees((d) => ({ ...d, coach: { ...d.coach, ...f(d.coach ?? {}) } })),
      definirRappel: (cle, r) => setDonnees((d) => ({ ...d, rappels: { ...(d.rappels ?? rappelsParDefaut(d.profil?.joursSport)), [cle]: r } })),
    }),
    [donnees, pret, jour, heure],
  );

  if (probleme) {
    return (
      <DonneesIllisibles
        abime={probleme === 'abime'}
        onReessayer={() => setEssai((n) => n + 1)}
        onRepartir={() => {
          setProbleme(null);
          setPret(true);
        }}
      />
    );
  }

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore doit être utilisé dans StoreProvider');
  return s;
}
