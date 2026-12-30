// Carte « Bilan de la semaine » : résumé des 7 derniers jours et ajustement de l'objectif kcal.
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Bouton, C, Carte, Texte } from '@/components/ui';
import { ajusterObjectif, enPause, objectifKcal, sansGrosRepas } from '@/lib/nutrition';
import { useStore } from '@/lib/store';
import { datesSeances } from '@/lib/journal-sport';
import { joursNotes, signe, statsSemaine } from '@/lib/progres';
import { bilanSemaine, decalerJour, ecartJours } from '@/lib/suivi';

export function BilanSemaine({ jour }: { jour: string }) {
  const { profil: complet, pesees, repas, bilans, seancesFaites, journalSport, enregistrerBilan } = useStore();
  const [ouvert, setOuvert] = useState(false);
  if (!complet) return null;
  // Le bilan règle l'objectif habituel, pas celui d'un jour de gros repas.
  const profil = sansGrosRepas(complet);

  // Pendant une pause, pas de bilan : l'objectif est de tenir, pas de perdre.
  if (enPause(profil, jour)) {
    const reste = ecartJours(jour, profil.pause!.fin) + 1;
    return (
      <Carte accent={C.cyan}>
        <Texte type="gras">🏖️ Pause : encore {reste} jour{reste > 1 ? 's' : ''}</Texte>
        <Texte type="petit">Ton objectif est au maintien. Profite, note tes repas si tu peux, et on reprend après. Réglage dans Profil.</Texte>
      </Carte>
    );
  }

  const dernier = bilans[bilans.length - 1]?.date ?? profil.debutProgramme;
  if (ecartJours(dernier, jour) < 7) return null;

  const kcal = objectifKcal(profil, jour);
  const apresPause = !!profil.pause && profil.pause.fin >= decalerJour(jour, -14);
  const b = bilanSemaine(pesees, repas, jour, kcal, (pertes) =>
    // Une pause récente fausse la vitesse de perte : on ne touche à rien.
    apresPause ? kcal :
    // Objectif atteint (maintien) : on ne corrige que si le poids bouge nettement 2 semaines de suite.
    profil.poidsCibleKg >= profil.poidsKg
      ? pertes.every((x) => x < -0.3)
        ? kcal - 125
        : pertes.every((x) => x > 0.3)
          ? kcal + 125
          : kcal
      : ajusterObjectif(profil, kcal, pertes));
  // Objectif réellement obtenu après ajustement (arrondi à 10 kcal, plancher), pour afficher le bon chiffre.
  const kcalPropose = objectifKcal({ ...profil, ajustementKcal: (profil.ajustementKcal ?? 0) + b.kcalPropose - kcal }, jour);
  // Séances des 7 derniers jours : le programme avance au rythme de chacun, pas avec le calendrier.
  const depuis = decalerJour(jour, -7);
  const faites = datesSeances(journalSport ?? [], seancesFaites, jour).filter((d) => d >= depuis && d < jour).length;

  // Comparaison avec les 7 jours d'avant.
  const donnees = { jours: joursNotes(repas), pesees, pas: {}, datesSeances: [] };
  const semaine = (debut: number) => statsSemaine(donnees, decalerJour(jour, debut), jour, () => kcal);
  const [cette, avant] = [semaine(-7), semaine(-14)];
  const ecartKcal = cette.moyenneKcal !== null && avant.moyenneKcal !== null ? cette.moyenneKcal - avant.moyenneKcal : null;

  const terminer = (kcalApres: number) => enregistrerBilan({ date: jour, kcalAvant: kcal, kcalApres, perteKg: b.perteKg });

  if (!ouvert) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => setOuvert(true)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          backgroundColor: C.backgroundElement,
          borderColor: C.orange,
          borderWidth: 1,
          borderRadius: 16,
          paddingHorizontal: 14,
          paddingVertical: 12,
          opacity: pressed ? 0.75 : 1,
        })}>
        <Texte>📊</Texte>
        <View style={{ flex: 1 }}>
          <Texte type="gras">Ton bilan de la semaine est prêt</Texte>
          <Texte type="petit">1 minute pour voir ta semaine</Texte>
        </View>
        <Texte type="gras" couleur={C.orange}>
          Voir ›
        </Texte>
      </Pressable>
    );
  }

  const ligne = (libelle: string, valeur: string) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderTopWidth: 1, borderTopColor: C.bordure }}>
      <Texte type="petit">{libelle}</Texte>
      <Texte type="gras">{valeur}</Texte>
    </View>
  );

  return (
    <Carte accent={C.orange}>
      <Texte type="label" couleur={C.orange}>
        BILAN DE LA SEMAINE
      </Texte>
      {ligne('Évolution du poids', b.perteKg === null ? '—' : Math.abs(b.perteKg) < 0.05 ? '0 kg' : `${b.perteKg > 0 ? '−' : '+'}${Math.abs(b.perteKg).toFixed(1).replace('.', ',')} kg`)}
      {ligne('Moyenne mangée', b.moyenneKcal === null ? '—' : `${b.moyenneKcal} kcal / jour`)}
      {ligne('Jours notés', `${b.joursNotes} / 7`)}
      {ecartKcal !== null && ligne('Par rapport à la semaine d’avant', `${signe(ecartKcal, 0)} kcal / jour`)}
      {cette.moyenneProteines !== null && ligne('Protéines', `${cette.moyenneProteines} g / jour`)}
      {ligne('Séances faites (7 derniers jours)', `${faites} / ${profil.joursSport}`)}
      <Texte>{apresPause && b.perteKg !== null ? 'Tu sors d’une pause : on garde ton objectif et on refait le point la semaine prochaine.' : b.message}</Texte>
      {kcalPropose !== kcal ? (
        <>
          <Bouton titre={`Passer à ${kcalPropose} kcal par jour`} onPress={() => terminer(kcalPropose)} />
          <Bouton titre={`Garder ${kcal} kcal`} secondaire onPress={() => terminer(kcal)} />
        </>
      ) : (
        <Bouton titre="OK, semaine suivante !" onPress={() => terminer(kcal)} />
      )}
    </Carte>
  );
}
