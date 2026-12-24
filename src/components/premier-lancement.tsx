// Premier lancement : le profil en 4 petites étapes, puis une liste « Pour bien démarrer » sur l'accueil.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';

import { CarteSauvegarde } from '@/components/sauvegarde';
import { Bouton, C, Carte, Champ, Choix, Ecran, Texte } from '@/components/ui';
import { disponible, ESSAI } from '@/lib/essai';
import { lireCleApi } from '@/lib/ia-commun';
import { MOMENTS, repasHabituels, type MomentRepas } from '@/lib/moments';
import { RAPPELS_POSSIBLES } from '@/lib/notifications';
import { LIBELLES_ACTIVITE, objectifMacros, perteHebdoAttendue, type NiveauActivite, type Rythme, type Sexe } from '@/lib/nutrition';
import { mesuresValides, problemePoids } from '@/lib/profil';
import { aujourdhui, useStore, type ProfilComplet } from '@/lib/store';
import type { Lieu, Niveau } from '@/lib/training';

const nombre = (s: string) => Number(s.replace(',', '.'));
const fr = (n: number) => String(n).replace('.', ',');
const TITRES = ['Toi', 'Ton objectif', 'Ton quotidien', 'Ton plan'];

/** Avec `onFermer` : simple aperçu depuis l'appli d'essai, rien n'est enregistré. */
export function PremierLancement({ onFermer }: { onFermer?: () => void } = {}) {
  const { enregistrerProfil, ajouterPesee } = useStore();
  const [etape, setEtape] = useState(onFermer ? 1 : 0);
  const [restaurer, setRestaurer] = useState(false);
  // Vrai après un appui sur « Continuer » avec une réponse à corriger : le message suit la saisie.
  const [verifier, setVerifier] = useState(false);
  const [prenom, setPrenom] = useState('');
  const [sexe, setSexe] = useState<Sexe | ''>('');
  const [age, setAge] = useState('');
  const [taille, setTaille] = useState('');
  const [poids, setPoids] = useState('');
  const [cible, setCible] = useState('');
  const [rythme, setRythme] = useState<Rythme>('normal');
  const [activite, setActivite] = useState<NiveauActivite>('leger');
  const [niveau, setNiveau] = useState<Niveau>('debutant');
  const [lieu, setLieu] = useState<Lieu>('maison');
  const [jours, setJours] = useState('3');
  const [regime, setRegime] = useState('');
  const [mesRepas, setMesRepas] = useState<MomentRepas[]>(repasHabituels(null));

  if (etape === 0) {
    return (
      <Ecran titre="Bienvenue" sousTitre={ESSAI ? 'Minceur ESSAI' : 'Appli Minceur'}>
        {ESSAI && (
          <Carte accent={C.orange}>
            <Texte type="gras">Appli d’essai</Texte>
            <Texte type="petit">
              Elle est séparée de la vraie et part de zéro. Pour retrouver tes données : dans la vraie appli, Profil › Sauvegarder mes données, puis ici « Restaurer une sauvegarde ». La vraie appli ne change pas.
            </Texte>
          </Carte>
        )}
        <Carte accent={C.accent}>
          <Texte type="gras">Prêt à commencer ?</Texte>
          <Texte type="petit">
            Quelques questions, 1 minute. Je calcule tes besoins en kcal et je prépare ton programme de sport sur 12 semaines.
          </Texte>
          <Bouton titre="Créer mon profil" onPress={() => (disponible('demarrage-2') ? setEtape(1) : router.navigate('/profil'))} />
        </Carte>
        {restaurer ? (
          <CarteSauvegarde />
        ) : (
          <Carte>
            <Texte type="gras">Tu as déjà un fichier de sauvegarde ?</Texte>
            <Texte type="petit">Récupère tout d’un coup : repas, pesées, profil et sport.</Texte>
            <Bouton titre="Restaurer une sauvegarde" secondaire onPress={() => setRestaurer(true)} />
          </Carte>
        )}
      </Ecran>
    );
  }

  const profil: ProfilComplet = {
    sexe: sexe || 'homme',
    age: nombre(age),
    tailleCm: nombre(taille),
    poidsKg: nombre(poids),
    poidsCibleKg: nombre(cible) || nombre(poids),
    activite,
    rythme,
    niveauSport: niveau,
    lieuSport: lieu,
    joursSport: Number(jours),
    debutProgramme: aujourdhui(),
    prenom: prenom.trim() || undefined,
    regime: regime.trim() || undefined,
    repasHabituels: repasHabituels({ repasHabituels: mesRepas }),
  };

  const probleme = (): string => {
    if (etape === 1) {
      if (!sexe) return 'Choisis homme ou femme : le calcul des kcal en dépend.';
      if (!(profil.age >= 16 && profil.age <= 100)) return 'Indique ton âge (16 à 100 ans).';
      if (!(profil.tailleCm >= 120 && profil.tailleCm <= 230)) return 'Indique ta taille en centimètres, par exemple 175.';
    }
    if (etape === 2) {
      if (!mesuresValides(profil)) return 'Indique ton poids en kg, par exemple 82,5.';
      return problemePoids(profil)?.message ?? '';
    }
    if (etape === 3 && mesRepas.length === 0) return 'Choisis au moins un repas.';
    return '';
  };
  const suivant = () => {
    const bloque = probleme() !== '';
    setVerifier(bloque);
    if (!bloque) setEtape(etape + 1);
  };
  const terminer = () => {
    if (onFermer) return onFermer();
    enregistrerProfil(profil);
    ajouterPesee({ date: aujourdhui(), poidsKg: profil.poidsKg });
  };
  const retour = () => {
    if (onFermer && etape === 1) return onFermer();
    setVerifier(false);
    setEtape(etape - 1);
  };

  const erreur = verifier ? probleme() : '';
  const macros = etape === 4 ? objectifMacros(profil) : null;
  const perte = etape === 4 ? perteHebdoAttendue(profil) : 0;
  const aPerdre = profil.poidsKg - profil.poidsCibleKg;

  return (
    // La clé remet l'écran en haut à chaque étape.
    <Ecran key={etape} titre={TITRES[etape - 1]} sousTitre={`Étape ${etape} sur ${TITRES.length}`}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {TITRES.map((t, i) => (
          <View key={t} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < etape ? C.accent : C.backgroundSelected }} />
        ))}
      </View>

      {etape === 1 && (
        <Carte>
          <Champ libelle="Prénom (facultatif)" value={prenom} onChangeText={setPrenom} placeholder="Alex" autoCapitalize="words" />
          <Choix libelle="Sexe" valeur={sexe} onChange={setSexe} options={[{ valeur: 'homme', texte: 'Homme' }, { valeur: 'femme', texte: 'Femme' }]} />
          <Champ libelle="Âge" keyboardType="number-pad" value={age} onChangeText={setAge} placeholder="30" />
          <Champ libelle="Taille (cm)" keyboardType="number-pad" value={taille} onChangeText={setTaille} placeholder="180" />
        </Carte>
      )}

      {etape === 2 && (
        <Carte>
          <Champ libelle="Poids actuel (kg)" keyboardType="decimal-pad" value={poids} onChangeText={setPoids} placeholder="90" />
          <Champ libelle="Poids visé (kg)" keyboardType="decimal-pad" value={cible} onChangeText={setCible} placeholder="80" />
          <Choix
            libelle="À quel rythme ?"
            valeur={rythme}
            onChange={setRythme}
            options={[
              { valeur: 'doux', texte: 'Doux' },
              { valeur: 'normal', texte: 'Normal' },
              { valeur: 'rapide', texte: 'Rapide' },
            ]}
          />
          <Texte type="petit">
            {rythme === 'doux' ? 'Le plus facile à tenir : tu manges presque normalement.' : rythme === 'normal' ? 'Le bon compromis pour la plupart des gens.' : 'Plus vite, mais avec plus de faim. Tu pourras ralentir quand tu veux.'}
          </Texte>
        </Carte>
      )}

      {etape === 3 && (
        <>
          <Carte>
            <Choix
              libelle="Activité au quotidien"
              valeur={activite}
              onChange={setActivite}
              options={(Object.keys(LIBELLES_ACTIVITE) as NiveauActivite[]).map((k) => ({ valeur: k, texte: LIBELLES_ACTIVITE[k] }))}
            />
          </Carte>
          <Carte>
            <Texte type="gras">Quels repas prends-tu d’habitude ?</Texte>
            <Texte type="petit">Tes kcal du jour sont réparties entre eux. Rien n’est obligatoire.</Texte>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {MOMENTS.map(({ valeur, texte }) => {
                if (valeur === 'boisson') return null;
                const actif = mesRepas.includes(valeur);
                return (
                  <Pressable
                    key={valeur}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: actif }}
                    aria-checked={actif}
                    accessibilityLabel={`${texte} : repas habituel`}
                    onPress={() => setMesRepas((l) => (actif ? l.filter((m) => m !== valeur) : [...l, valeur]))}
                    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 14, backgroundColor: actif ? C.accent : C.backgroundSelected }}>
                    <Texte type="gras" couleur={actif ? C.accentText : C.text}>
                      {actif ? '✓ ' : ''}
                      {texte}
                    </Texte>
                  </Pressable>
                );
              })}
            </View>
          </Carte>
          <Carte>
            <Choix
              libelle="Ton niveau en sport"
              valeur={niveau}
              onChange={setNiveau}
              options={[
                { valeur: 'debutant', texte: 'Débutant' },
                { valeur: 'intermediaire', texte: 'Intermédiaire' },
                { valeur: 'avance', texte: 'Avancé' },
              ]}
            />
            <Choix
              libelle="Où ?"
              valeur={lieu}
              onChange={setLieu}
              options={[
                { valeur: 'maison', texte: 'Maison sans matériel' },
                { valeur: 'halteres', texte: 'Maison avec haltères' },
                { valeur: 'salle', texte: 'Salle' },
              ]}
            />
            <Choix libelle="Séances par semaine" valeur={jours} onChange={setJours} options={['2', '3', '4', '5', '6'].map((n) => ({ valeur: n, texte: n }))} />
          </Carte>
          <Carte>
            <Champ libelle="Régime ou allergies (facultatif)" value={regime} onChangeText={setRegime} placeholder="Ex. pas de porc, allergie aux noix" multiline />
          </Carte>
        </>
      )}

      {macros && (
        <Carte accent={C.accent}>
          <Texte type="label">CHAQUE JOUR</Texte>
          <Texte type="grosChiffre">{macros.kcal} kcal</Texte>
          <Texte>dont {macros.proteinesG} g de protéines, pour garder tes muscles et caler.</Texte>
          {aPerdre > 0 && perte > 0 && (
            <Texte type="petit">
              Environ {fr(Number(perte.toFixed(1)))} kg par semaine, soit à peu près {Math.ceil(aPerdre / perte)} semaines pour arriver à {fr(profil.poidsCibleKg)} kg. C’est une estimation : l’appli ajuste avec tes pesées.
            </Texte>
          )}
          <Texte type="petit">Sport : {jours} séances par semaine, à ton rythme. Tout se change dans Profil.</Texte>
          <Texte type="petit">Conseils généraux, ne remplace pas un avis médical. En cas de maladie, de grossesse ou de troubles alimentaires, demande l’avis d’un professionnel.</Texte>
        </Carte>
      )}

      {erreur !== '' && (
        <Texte type="gras" couleur={C.orange}>
          {erreur}
        </Texte>
      )}
      <Bouton titre={etape === TITRES.length ? (onFermer ? 'Fin de l’essai' : 'C’est parti') : 'Continuer'} onPress={etape === TITRES.length ? terminer : suivant} />
      <Bouton titre={onFermer && etape === 1 ? 'Quitter l’essai' : 'Retour'} secondaire onPress={retour} />
    </Ecran>
  );
}

/** « Pour bien démarrer » : ce qu'il reste à faire après la création du profil. */
export function BienDemarrer() {
  const { demarrage, repas, rappels, finirDemarrage } = useStore();
  const [cle, setCle] = useState<boolean | null>(null);
  const affichee = !!demarrage && disponible('demarrage-2');

  useEffect(() => {
    if (!affichee) return;
    const lire = () => lireCleApi().then((c) => setCle(!!c), () => setCle(false));
    lire();
    // La clé se colle sur la page Profil, sans prévenir l'accueil : on relit de temps en temps.
    const t = setInterval(lire, 3000);
    const abo = AppState.addEventListener('change', (e) => e === 'active' && lire());
    return () => {
      clearInterval(t);
      abo.remove();
    };
  }, [affichee]);

  if (!affichee || cle === null) return null;
  const taches = [
    { fait: cle, titre: 'Activer l’IA (gratuit, 5 min)', detail: 'Pour les kcal en photo et le coach', onPress: () => router.navigate({ pathname: '/profil', params: { haut: 'cle' } }) },
    { fait: repas.length > 0, titre: 'Noter ton premier repas', detail: 'Photo, code-barres ou à la main', onPress: () => router.navigate('/repas') },
    ...(RAPPELS_POSSIBLES
      ? [{ fait: Object.values(rappels ?? {}).some((r) => r.actif), titre: 'Choisir tes rappels', detail: 'Repas, sport, pesée', onPress: () => router.navigate({ pathname: '/profil', params: { haut: 'rappels' } }) }]
      : []),
  ];
  const faites = taches.filter((t) => t.fait).length;

  return (
    <Carte accent={C.accent}>
      <Texte type="label" couleur={C.accent}>
        POUR BIEN DÉMARRER · {faites}/{taches.length}
      </Texte>
      {taches.map((t) => (
        <Pressable
          key={t.titre}
          accessibilityRole="button"
          disabled={t.fait}
          onPress={t.onPress}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, opacity: pressed ? 0.7 : 1 })}>
          <Texte type="chiffre" couleur={t.fait ? C.accent : C.textSecondary}>
            {t.fait ? '✓' : '○'}
          </Texte>
          <View style={{ flex: 1 }}>
            <Texte type="gras" couleur={t.fait ? C.textSecondary : C.text}>
              {t.titre}
            </Texte>
            {!t.fait && <Texte type="petit">{t.detail}</Texte>}
          </View>
          {!t.fait && <Texte type="gras">›</Texte>}
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" onPress={finirDemarrage} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }}>
        <Texte type="gras" couleur={C.textSecondary}>
          {faites === taches.length ? 'Terminé, masquer' : 'Masquer'}
        </Texte>
      </Pressable>
    </Carte>
  );
}
