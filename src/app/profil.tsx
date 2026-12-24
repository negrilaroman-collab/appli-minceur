import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { CarteChoixTheme } from '@/components/choix-theme';
import { ThemedText } from '@/components/themed-text';
import { CarteCleGemini } from '@/components/cle-gemini';
import { CarteIdentite, CartePause } from '@/components/profil-resume';
import { CarteRappels } from '@/components/rappels';
import { CarteSauvegarde } from '@/components/sauvegarde';
import { CarteSignalerProbleme } from '@/components/signaler-probleme';
import { CarteTelephone } from '@/components/telephone';
import { CarteVersion } from '@/components/version';
import { Bouton, C, Carte, Champ, Choix, Ecran } from '@/components/ui';
import {
  LIBELLES_ACTIVITE,
  depenseTotale,
  enPause,
  metabolismeDeBase,
  objectifMacros,
  perteHebdoAttendue,
  type NiveauActivite,
  type Rythme,
  type Sexe,
} from '@/lib/nutrition';
import { disponible } from '@/lib/essai';
import { MOMENTS, repasHabituels, type MomentRepas } from '@/lib/moments';
import { mesuresValides, problemePoids } from '@/lib/profil';
import { aujourdhui, useStore, type ProfilComplet } from '@/lib/store';
import type { Lieu, Niveau } from '@/lib/training';

const nombre = (s: string) => Number(s.replace(',', '.'));

export default function ProfilScreen() {
  const { profil, enregistrerProfil, ajouterPesee } = useStore();
  // Venu d'un message « ajoute ta clé » ou « choisis tes rappels » : la carte demandée passe en premier.
  const params = useLocalSearchParams<{ cle?: string; haut?: 'cle' | 'rappels' }>();
  const cleEnHaut = params.haut ? params.haut === 'cle' : params.cle === '1';
  const rappelsEnHaut = params.haut === 'rappels';
  const [sexe, setSexe] = useState<Sexe>(profil?.sexe ?? 'homme');
  const [age, setAge] = useState(String(profil?.age ?? ''));
  const [taille, setTaille] = useState(String(profil?.tailleCm ?? ''));
  const [poids, setPoids] = useState(String(profil?.poidsKg ?? ''));
  const [cible, setCible] = useState(String(profil?.poidsCibleKg ?? ''));
  const [activite, setActivite] = useState<NiveauActivite>(profil?.activite ?? 'leger');
  const [rythme, setRythme] = useState<Rythme>(profil?.rythme ?? 'normal');
  const [niveau, setNiveau] = useState<Niveau>(profil?.niveauSport ?? 'debutant');
  const [lieu, setLieu] = useState<Lieu>(profil?.lieuSport ?? 'maison');
  const [jours, setJours] = useState(String(profil?.joursSport ?? 3));
  const [prenom, setPrenom] = useState(profil?.prenom ?? '');
  const [regime, setRegime] = useState(profil?.regime ?? '');

  const [mesRepas, setMesRepas] = useState<MomentRepas[]>(profil?.repasHabituels ?? []);

  // L'écran reste chargé entre les onglets : on recopie le profil enregistré (ex. après une pesée sur « Aujourd'hui »).
  useEffect(() => {
    if (!profil) return;
    setSexe(profil.sexe);
    setAge(String(profil.age));
    setTaille(String(profil.tailleCm));
    setPoids(String(profil.poidsKg));
    setCible(String(profil.poidsCibleKg));
    setActivite(profil.activite);
    setRythme(profil.rythme);
    setNiveau(profil.niveauSport);
    setLieu(profil.lieuSport);
    setJours(String(profil.joursSport));
    setPrenom(profil.prenom ?? '');
    setRegime(profil.regime ?? '');
    setMesRepas(profil.repasHabituels ?? []);
  }, [profil]);
  const brouillon: ProfilComplet = {
    sexe,
    age: nombre(age),
    tailleCm: nombre(taille),
    poidsKg: nombre(poids),
    poidsCibleKg: nombre(cible) || nombre(poids),
    activite,
    rythme,
    niveauSport: niveau,
    lieuSport: lieu,
    joursSport: Math.min(6, Math.max(2, nombre(jours) || 3)),
    debutProgramme: profil?.debutProgramme ?? aujourdhui(),
    ajustementKcal: profil?.ajustementKcal,
    prenom: prenom.trim() || undefined,
    regime: regime.trim() || undefined,
    pause: profil?.pause,
    repasHabituels: mesRepas.length ? repasHabituels({ repasHabituels: mesRepas }) : undefined,
  };
  const valide = mesuresValides(brouillon);
  const joursSaisis = nombre(jours);

  const enregistrer = () => {
    if (!valide) {
      Alert.alert('Profil incomplet', "Vérifie l'âge (16-100), la taille en cm et le poids en kg.");
      return;
    }
    const probleme = problemePoids(brouillon);
    if (probleme) {
      Alert.alert(probleme.titre, probleme.message);
      return;
    }
    if (!(joursSaisis >= 2 && joursSaisis <= 6)) {
      Alert.alert('Jours de sport', 'Choisis entre 2 et 6 jours de sport par semaine.');
      return;
    }
    enregistrerProfil(brouillon);
    if (!profil || profil.poidsKg !== brouillon.poidsKg) ajouterPesee({ date: aujourdhui(), poidsKg: brouillon.poidsKg });
    router.navigate('/');
  };

  const macros = valide ? objectifMacros(brouillon) : null;
  const kcalEnregistre = profil ? objectifMacros(profil).kcal : null;
  const modifie = !!profil && (Object.keys(brouillon) as (keyof ProfilComplet)[]).some((k) => k !== 'pause' && String(brouillon[k] ?? '') !== String(profil[k] ?? ''));
  // La pause met la perte à zéro : la vitesse affichée est celle d'après.
  const perte = valide ? perteHebdoAttendue({ ...brouillon, pause: undefined }, objectifMacros({ ...brouillon, pause: undefined }).kcal) : 0;

  return (
    <Ecran titre="Mon profil">
      {cleEnHaut && <CarteCleGemini />}
      {rappelsEnHaut && <CarteRappels />}
      {profil && <CarteIdentite />}
      <Carte>
        <Champ libelle="Prénom (facultatif)" value={prenom} onChangeText={setPrenom} placeholder="Roman" autoCapitalize="words" />
        <Choix libelle="Sexe" valeur={sexe} onChange={setSexe} options={[{ valeur: 'homme', texte: 'Homme' }, { valeur: 'femme', texte: 'Femme' }]} />
        <Champ libelle="Âge" keyboardType="number-pad" value={age} onChangeText={setAge} placeholder="30" />
        <Champ libelle="Taille (cm)" keyboardType="number-pad" value={taille} onChangeText={setTaille} placeholder="180" />
        <Champ libelle="Poids actuel (kg)" keyboardType="decimal-pad" value={poids} onChangeText={setPoids} placeholder="90" />
        <Champ libelle="Poids visé (kg)" keyboardType="decimal-pad" value={cible} onChangeText={setCible} placeholder="80" />
      </Carte>

      <Carte>
        <Choix
          libelle="Activité au quotidien"
          valeur={activite}
          onChange={setActivite}
          options={(Object.keys(LIBELLES_ACTIVITE) as NiveauActivite[]).map((k) => ({ valeur: k, texte: LIBELLES_ACTIVITE[k] }))}
        />
        <Choix
          libelle="Rythme de perte"
          valeur={rythme}
          onChange={setRythme}
          options={[
            { valeur: 'doux', texte: 'Doux' },
            { valeur: 'normal', texte: 'Normal' },
            { valeur: 'rapide', texte: 'Rapide' },
          ]}
        />
      </Carte>

      <Carte>
        <ThemedText type="smallBold">Sport</ThemedText>
        <Choix
          libelle="Niveau"
          valeur={niveau}
          onChange={setNiveau}
          options={[
            { valeur: 'debutant', texte: 'Débutant' },
            { valeur: 'intermediaire', texte: 'Intermédiaire' },
            { valeur: 'avance', texte: 'Avancé' },
          ]}
        />
        <Choix
          libelle="Lieu"
          valeur={lieu}
          onChange={setLieu}
          options={[
            { valeur: 'maison', texte: 'Maison sans matériel' },
            { valeur: 'halteres', texte: 'Maison avec haltères' },
            { valeur: 'salle', texte: 'Salle' },
          ]}
        />
        <Champ libelle="Jours de sport par semaine (2 à 6)" keyboardType="number-pad" value={jours} onChangeText={setJours} />
      </Carte>

      {/* À valider dans l'appli d'essai avant tout le monde. */}
      {disponible('repas-habituels') && (
        <Carte>
          <ThemedText type="smallBold">Mes repas habituels</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Choisis ceux que tu prends d’habitude : tes kcal sont réparties entre eux. Tu peux toujours en noter un autre.
            {mesRepas.length ? '' : ' Rien de choisi : l’appli compte sur un déjeuner et un dîner.'}
          </ThemedText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {MOMENTS.map(({ valeur, texte }) => {
              if (valeur === 'boisson') return null;
              const actif = mesRepas.includes(valeur);
              const basculer = () => setMesRepas((l) => MOMENTS.map((m) => m.valeur).filter((m): m is MomentRepas => m !== 'boisson' && (m === valeur ? !actif : l.includes(m))));
              return (
                <Pressable
                  key={valeur}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: actif }}
                  aria-checked={actif}
                  accessibilityLabel={`${texte} : repas habituel`}
                  onPress={basculer}
                  style={{ borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: actif ? C.accent : C.backgroundSelected }}>
                  <ThemedText type="smallBold" style={{ color: actif ? C.accentText : C.text }}>
                    {actif ? '✓ ' : ''}
                    {texte}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </Carte>
      )}

      <Carte>
        <ThemedText type="smallBold">Pour le coach IA</ThemedText>
        <Champ
          libelle="Régime ou allergies (facultatif)"
          value={regime}
          onChangeText={setRegime}
          placeholder="Ex. pas de porc, allergie aux noix, végétarien"
          multiline
        />
        <ThemedText type="small" themeColor="textSecondary">
          Le coach en tiendra compte dans ses idées de repas.
        </ThemedText>
      </Carte>

      {macros && (
        <Carte>
          <ThemedText type="smallBold">Tes chiffres</ThemedText>
          {enPause(brouillon) && <ThemedText type="small">🏖️ Pause en cours : objectif au maintien.</ThemedText>}
          {modifie && kcalEnregistre !== null && kcalEnregistre !== macros.kcal && (
            <ThemedText type="smallBold">
              Avec tes changements : {kcalEnregistre} → {macros.kcal} kcal par jour
            </ThemedText>
          )}
          <ThemedText type="small">Métabolisme de base : {metabolismeDeBase(brouillon)} kcal</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Ce que ton corps brûle même au repos complet (respirer, battre du cœur, garder sa chaleur).
          </ThemedText>
          <ThemedText type="small">Dépense totale : {depenseTotale(brouillon)} kcal</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Ce que tu brûles en tout dans une journée, avec tes déplacements et ton sport. Manger autant = poids stable.
          </ThemedText>
          <ThemedText type="small">
            Objectif : {macros.kcal} kcal/jour · {macros.proteinesG} g protéines · {macros.lipidesG} g lipides · {macros.glucidesG} g glucides
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Un peu moins que ta dépense : ton corps puise la différence dans ses réserves. Les protéines protègent tes muscles et calent.
          </ThemedText>
          <ThemedText type="small">Perte attendue : environ {perte.toFixed(2).replace('.', ',')} kg/semaine</ThemedText>
          {brouillon.poidsKg > brouillon.poidsCibleKg && perte > 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              Soit environ {Math.ceil((brouillon.poidsKg - brouillon.poidsCibleKg) / perte)} semaines pour atteindre{' '}
              {brouillon.poidsCibleKg} kg. Le poids varie d’un jour à l’autre : regarde la tendance, pas une seule pesée.
            </ThemedText>
          )}
        </Carte>
      )}

      {modifie && (
        <ThemedText type="small" style={{ textAlign: 'center' }}>
          Tu as des changements pas encore enregistrés.
        </ThemedText>
      )}
      <Bouton titre="Enregistrer" onPress={enregistrer} />
      {profil && <CartePause modifie={modifie} />}

      {!cleEnHaut && <CarteCleGemini />}
      {!rappelsEnHaut && <CarteRappels />}
      {profil && <CarteTelephone />}
      <CarteChoixTheme />
      <CarteSauvegarde />
      <CarteSignalerProbleme />
      <CarteVersion />
      <ThemedText type="small" themeColor="textSecondary">
        Conseils généraux, ne remplace pas un avis médical. En cas de maladie, grossesse ou troubles alimentaires, demande l'avis d'un professionnel.
      </ThemedText>
    </Ecran>
  );
}
