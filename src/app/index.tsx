import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { CarteAValider } from '@/components/a-valider';
import { BilanSemaine } from '@/components/bilan-semaine';
import { CarteActivite } from '@/components/activite';
import { CarteBoissons } from '@/components/boissons';
import { objectifEauMl } from '@/lib/eau';
import { CourbePoids } from '@/components/courbe-poids';
import { CarteDefiAmis } from '@/components/defi-amis';
import { CartePhotosProgression } from '@/components/photos-progression';
import { LigneGrosRepas } from '@/components/gros-repas';
import { FeteObjectifs, useFeteObjectifs } from '@/components/fete-objectifs';
import { ObjectifsDuJour } from '@/components/objectifs-du-jour';
import { PersonnaliserAccueil } from '@/components/personnaliser-accueil';
import { BandeauTrophee, BoutonSerie, EcranRegularite } from '@/components/regularite';
import { CarteTourTaille } from '@/components/tour-taille';
import { BandeauMiseAJour, BandeauNouveautes } from '@/components/mise-a-jour';
import { BandeauSauvegarde } from '@/components/sauvegarde';
import { BienDemarrer, PremierLancement } from '@/components/premier-lancement';
import { BandeauQuoiDeNeuf } from '@/components/version';
import { ModeRestaurant } from '@/components/mode-restaurant';
import { Anneau, Bouton, C, Carte, Champ, Ecran, MiniBarre, Raccourci, Repli, Segments, Texte } from '@/components/ui';
import { useRegularite } from '@/hooks/use-regularite';
import type { BlocAccueil } from '@/lib/accueil';
import { disponible, ESSAI } from '@/lib/essai';
import { regimeComplet } from '@/lib/coach-perso';
import { medaille } from '@/lib/defi';
import { classement, place } from '@/lib/defi-groupe';
import { bilanTourTaille } from '@/lib/seance-guidee';
import { moyenne7Jours, objectifMacros } from '@/lib/nutrition';
import { conseilDuMoment } from '@/lib/objectifs-jour';
import { cleSeance, semaineEnCours, useStore } from '@/lib/store';
import { dateArrivee, decalerJour, libelleDateArrivee, semainesJusquaCible, vitesseHebdo } from '@/lib/suivi';
import { genererProgramme } from '@/lib/training';

function dateLongue(jour: string): string {
  return new Date(`${jour}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

export default function AujourdhuiScreen() {
  const { pret, jour, heure, profil, repas, pesees, ajouterPesee, seancesFaites, semaineSport, tourTaille, eauMl, ajouterEau, amisDefi, accueilMasque, coach } = useStore();
  const regularite = useRegularite(jour);
  const [poids, setPoids] = useState('');
  const [joursAvant, setJoursAvant] = useState<'0' | '1' | '2'>('0');
  const [saisiePoids, setSaisiePoids] = useState(false);
  const [resto, setResto] = useState(false);
  const [voirRegularite, setVoirRegularite] = useState(false);

  const objectifs = regularite?.objectifs(jour) ?? [];
  const fete = useFeteObjectifs({ jour, objectifs, actif: !accueilMasque?.includes('objectifs'), cache: resto || voirRegularite });

  if (!pret) return <Ecran titre="Aujourd'hui">{null}</Ecran>;

  if (!profil || !regularite) return <PremierLancement />;

  const objectif = objectifMacros(profil, jour);
  const duJour = repas.filter((r) => r.date === jour);
  const total = duJour.reduce(
    (t, r) => ({ kcal: t.kcal + r.kcal, p: t.p + r.proteinesG, l: t.l + r.lipidesG, g: t.g + r.glucidesG }),
    { kcal: 0, p: 0, l: 0, g: 0 },
  );
  const restant = Math.round(objectif.kcal - total.kcal);
  const moyenne = moyenne7Jours(pesees, jour);
  const perdu = pesees.length > 0 ? pesees[0].poidsKg - (moyenne ?? profil.poidsKg) : 0;
  const vitesse = vitesseHebdo(pesees, jour);
  const semainesRestantes = semainesJusquaCible(moyenne ?? profil.poidsKg, profil.poidsCibleKg, vitesse);
  const conseil = conseilDuMoment({
    heure,
    jourDuMois: Number(jour.slice(8)),
    repasNotes: duJour.filter((r) => r.moment !== 'boisson').length,
    restantKcal: restant,
    restantProteinesG: objectif.proteinesG - total.p,
    eauMl: eauMl[jour] ?? 0,
    objectifEauMl: objectifEauMl(profil.poidsKg),
    regime: regimeComplet(profil.regime, coach?.souvenirs),
  });
  const montre = (bloc: BlocAccueil) => !accueilMasque?.includes(bloc);

  const programme = genererProgramme({ niveau: profil.niveauSport, lieu: profil.lieuSport, joursParSemaine: profil.joursSport });
  const semaineNum = semaineEnCours({ profil, seancesFaites, semaineSport }, programme);
  const semaine = programme[semaineNum - 1];

  const faites = semaine.seances.filter((_, i) => seancesFaites.includes(cleSeance(profil.debutProgramme, semaineNum, i))).length;

  // Pesée oubliée : on peut la noter pour hier ou avant-hier.
  const datePesee = decalerJour(jour, -Number(joursAvant));
  const peseeExistante = pesees.find((p) => p.date === datePesee);
  const peseeDuJour = pesees.some((p) => p.date === jour);
  const peser = () => {
    const v = Number(poids.replace(',', '.'));
    if (v >= 35 && v <= 300) {
      ajouterPesee({ date: datePesee, poidsKg: v });
      setPoids('');
      setJoursAvant('0');
      setSaisiePoids(false);
    } else Alert.alert('Pesée', 'Entre ton poids en kg, par exemple 88,5.');
  };

  const prochaine = semaine.seances.findIndex((_, i) => !seancesFaites.includes(cleSeance(profil.debutProgramme, semaineNum, i)));
  const ouvrirSeance = () =>
    prochaine >= 0 && semaine.seances[prochaine].exercices.length > 0
      ? router.navigate({ pathname: '/sport', params: { seance: String(prochaine), t: String(Date.now()) } })
      : router.navigate('/sport');

  // Résumés des lignes repliées (pour voir l'essentiel sans ouvrir).
  const hier = decalerJour(jour, -1);
  const scoreHier = regularite.score(hier);
  const groupe = classement(Array.from({ length: 7 }, (_, i) => regularite.score(decalerJour(hier, i - 6))), amisDefi ?? {}, hier).filter((l) => l.rang !== null);
  const maPlace = groupe.find((l) => l.moi)?.rang;
  const resumeDefi = groupe.length > 1 && maPlace ? `${place(maPlace)} sur ${groupe.length}` : scoreHier === null ? 'hier : pas noté' : `hier : ${medaille(scoreHier).emoji} ${scoreHier} %`;
  const tour = bilanTourTaille(tourTaille ?? []);

  return (
    <Ecran
      titre={profil.prenom?.trim() ? `Salut ${profil.prenom.trim()} 👋` : "Aujourd'hui"}
      sousTitre={ESSAI ? `Essai · ${dateLongue(jour)}` : dateLongue(jour)}
      droite={<BoutonSerie jours={regularite.serie.jours} onPress={() => setVoirRegularite(true)} />}
      dessus={fete.fete && <FeteObjectifs fete={fete.fete} onFin={fete.finir} />}>
      <BandeauMiseAJour />
      <BandeauNouveautes />
      <CarteAValider />
      <BandeauQuoiDeNeuf />
      <BienDemarrer />
      <BilanSemaine jour={jour} />
      <BandeauSauvegarde />
      <BandeauTrophee trophees={regularite.trophees} onVoir={() => setVoirRegularite(true)} />

      {/* 1. Les kcal du jour : anneau + macros dans une seule carte */}
      <Carte>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Anneau valeur={total.kcal} cible={objectif.kcal} taille={128} epaisseur={11}>
            <Texte type="chiffre" style={{ fontSize: 28 }} couleur={restant >= 0 ? C.text : C.orange}>
              {restant >= 0 ? restant : `+${-restant}`}
            </Texte>
            <Texte type="label" style={{ fontSize: 9 }}>
              {restant >= 0 ? 'RESTANTES' : 'EN PLUS'}
            </Texte>
          </Anneau>
          <View style={{ flex: 1, gap: 8 }}>
            <Texte type="petit">
              <Texte type="gras">{Math.round(total.kcal)}</Texte> mangées sur <Texte type="gras" couleur={C.accent}>{objectif.kcal}</Texte> kcal
            </Texte>
            <MiniBarre libelle="Protéines" valeur={total.p} cible={objectif.proteinesG} unite="g" couleur={C.orange} plusEstMieux />
            <MiniBarre libelle="Glucides" valeur={total.g} cible={objectif.glucidesG} unite="g" couleur={C.cyan} />
            <MiniBarre libelle="Lipides" valeur={total.l} cible={objectif.lipidesG} unite="g" couleur={C.jaune} />
          </View>
        </View>
        {restant < 0 && <Texte type="petit">Pas grave : c’est la moyenne de la semaine qui compte. Demain, on reprend normalement.</Texte>}
      </Carte>

      {disponible('gros-repas') && <LigneGrosRepas rappel />}

      {/* 2. Raccourcis : ce qu'on fait le plus souvent, en un geste */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Raccourci icone="📷" titre="Repas" onPress={() => router.navigate({ pathname: '/repas', params: { mode: 'photo', t: String(Date.now()) } })} />
        <Raccourci icone="▥" titre="Scanner" couleur={C.cyan} onPress={() => router.navigate({ pathname: '/repas', params: { mode: 'scan', t: String(Date.now()) } })} />
        <Raccourci icone="🍽️" titre="Resto" couleur={C.jaune} onPress={() => setResto(true)} />
        <Raccourci icone="💬" titre="Coach" couleur={C.orange} onPress={() => router.navigate('/coach')} />
      </View>

      {/* 3. Objectifs du jour, puis eau et pas : une ligne chacun */}
      {(montre('objectifs') || montre('eau')) && (
        <Carte>
          {montre('objectifs') && <ObjectifsDuJour objectifs={objectifs} onEau={() => ajouterEau(jour, 250)} onRevoir={fete.revoir} />}
          {montre('eau') && (
            <>
              <CarteBoissons jour={jour} compact />
              <CarteActivite jour={jour} compact />
            </>
          )}
        </Carte>
      )}

      {/* 4. Séance du jour */}
      {montre('sport') && (
        <Pressable
          accessibilityRole="button"
          onPress={ouvrirSeance}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.backgroundElement, borderRadius: 22, borderWidth: 1, borderColor: C.bordure, padding: 14, opacity: pressed ? 0.75 : 1 })}>
          <View style={{ flex: 1, gap: 6 }}>
            <Texte type="label">
              SPORT · SEMAINE {semaineNum}/12 · {semaine.bloc.toUpperCase()}
            </Texte>
            <Texte type="gras">
              {prochaine >= 0 ? `Prochaine : ${semaine.seances[prochaine].titre}` : 'Toutes les séances de la semaine sont faites 💪'}
            </Texte>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {semaine.seances.map((_, i) => (
                <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < faites ? C.cyan : C.backgroundSelected }} />
              ))}
            </View>
          </View>
          <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: prochaine >= 0 ? C.orange : C.backgroundSelected }}>
            <Texte type="gras" couleur={prochaine >= 0 ? C.accentText : C.text}>
              {prochaine >= 0 ? '▶' : '›'}
            </Texte>
          </View>
        </Pressable>
      )}

      {/* 5. Poids : chiffres + courbe ; la saisie s'ouvre d'un geste */}
      <Carte>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View>
            <Texte type="label">POIDS · MOYENNE 7 J</Texte>
            <Texte type="chiffre">
              {moyenne ? moyenne.toFixed(1).replace('.', ',') : profil.poidsKg} kg{' '}
              {perdu > 0 && (
                <Texte type="gras" couleur={C.accent}>
                  −{perdu.toFixed(1).replace('.', ',')}
                </Texte>
              )}
            </Texte>
            <Texte type="petit">objectif {String(profil.poidsCibleKg).replace('.', ',')} kg</Texte>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setSaisiePoids(!saisiePoids)}
            style={({ pressed }) => ({ backgroundColor: saisiePoids ? C.backgroundSelected : C.accent, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, opacity: pressed ? 0.75 : 1 })}>
            <Texte type="gras" couleur={saisiePoids ? C.text : C.accentText}>
              {saisiePoids ? 'Fermer' : peseeDuJour ? '✓ Pesé' : '+ Pesée'}
            </Texte>
          </Pressable>
        </View>
        {saisiePoids && (
          <>
            <Segments
              valeur={joursAvant}
              onChange={setJoursAvant}
              options={[
                { valeur: '0', texte: 'Aujourd’hui' },
                { valeur: '1', texte: 'Hier' },
                { valeur: '2', texte: 'Avant-hier' },
              ]}
            />
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Champ
                  autoFocus
                  keyboardType="decimal-pad"
                  value={poids}
                  onChangeText={setPoids}
                  onSubmitEditing={peser}
                  placeholder={
                    peseeExistante
                      ? `Corriger (${String(peseeExistante.poidsKg).replace('.', ',')} kg)`
                      : joursAvant === '0'
                        ? `Pesée du jour (${profil.poidsKg})`
                        : `Pesée ${joursAvant === '1' ? 'd’hier' : 'd’avant-hier'} (kg)`
                  }
                />
              </View>
              <Bouton titre="OK" onPress={peser} />
            </View>
          </>
        )}
        <CourbePoids pesees={pesees} cible={profil.poidsCibleKg} aujourdhui={jour} />
        {vitesse !== null && (
          <Texte type="petit" couleur={vitesse < 0 ? C.accent : C.text}>
            {vitesse < -0.05
              ? `−${(-vitesse).toFixed(1).replace('.', ',')} kg par semaine.`
              : vitesse > 0.05
                ? `+${vitesse.toFixed(1).replace('.', ',')} kg par semaine ces 4 dernières semaines.`
                : 'Poids stable ces 4 dernières semaines.'}
            {semainesRestantes ? ` ${String(profil.poidsCibleKg).replace('.', ',')} kg vers ${libelleDateArrivee(dateArrivee(jour, semainesRestantes), jour)}.` : ''}
          </Texte>
        )}
      </Carte>

      {/* 6. Le reste, rangé : on ouvre seulement ce qu'on veut */}
      {(montre('defi') || montre('tour-taille') || montre('photos')) && (
        <View style={{ gap: 8 }}>
          <Texte type="label">PLUS</Texte>
          {montre('defi') && (
            <Repli cle="defi" icone="🏆" titre="Défi entre amis" resume={resumeDefi}>
              <CarteDefiAmis regularite={regularite} />
            </Repli>
          )}
          {montre('tour-taille') && (
            <Repli
              cle="tour-taille"
              icone="📏"
              titre="Tour de taille"
              resume={tour ? `${String(tour.dernier.cm).replace('.', ',')} cm${tour.ecartCm < 0 ? ` (−${String(Math.round(-tour.ecartCm * 10) / 10).replace('.', ',')})` : ''}` : 'à mesurer'}
              couleurResume={tour && tour.ecartCm < 0 ? C.accent : undefined}>
              <CarteTourTaille jour={jour} />
            </Repli>
          )}
          {montre('photos') && (
            <Repli cle="photos" icone="📸" titre="Photos de progression">
              <CartePhotosProgression jour={jour} />
            </Repli>
          )}
        </View>
      )}

      {montre('conseil') && (
        <Texte type="petit" style={{ textAlign: 'center', paddingHorizontal: 8 }}>
          💡 {conseil}
        </Texte>
      )}
      <PersonnaliserAccueil />

      {voirRegularite && <EcranRegularite r={regularite} onFermer={() => setVoirRegularite(false)} />}
      <ModeRestaurant visible={resto} onFermer={() => setResto(false)} />
    </Ecran>
  );
}
