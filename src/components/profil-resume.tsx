// Page Profil : résumé en haut (poids de forme, chemin parcouru) et pause « fêtes / vacances ».
import { Alert, View } from 'react-native';

import { Bouton, C, Carte, Texte } from '@/components/ui';
import { depenseTotale, enPause, objectifKcal } from '@/lib/nutrition';
import { poidsMinimum } from '@/lib/profil';
import { cheminParcouru, signe, virgule } from '@/lib/progres';
import { dateFr } from '@/lib/sauvegarde';
import { aujourdhui, useStore } from '@/lib/store';
import { decalerJour, ecartJours } from '@/lib/suivi';

export function BarreChemin({ pct }: { pct: number }) {
  return (
    <View style={{ height: 12, borderRadius: 6, backgroundColor: C.backgroundSelected, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height: '100%', borderRadius: 6, backgroundColor: C.accent }} />
      {[25, 50, 75].map((q) => (
        <View key={q} style={{ position: 'absolute', left: `${q}%`, top: 0, bottom: 0, width: 2, backgroundColor: C.backgroundElement }} />
      ))}
    </View>
  );
}

export function CarteIdentite() {
  const { profil, pesees } = useStore();
  if (!profil) return null;
  const jour = aujourdhui();
  const chemin = cheminParcouru(pesees, profil.poidsCibleKg, jour);
  const mini = poidsMinimum(profil.tailleCm);
  const maxi = Math.floor(24.9 * (profil.tailleCm / 100) ** 2);
  const poids = chemin?.actuelKg ?? profil.poidsKg;
  const jours = Math.max(1, ecartJours(profil.debutProgramme, jour) + 1);
  return (
    <Carte>
      <Texte type="label">OÙ TU EN ES · JOUR {jours}</Texte>
      <Texte type="chiffre">
        {virgule(poids)} kg{' '}
        {chemin && chemin.perduKg >= 0.05 && (
          <Texte type="gras" couleur={C.accent}>
            {signe(-chemin.perduKg)} kg
          </Texte>
        )}
      </Texte>
      {chemin && <BarreChemin pct={chemin.pct} />}
      <Texte type="petit">
        {chemin ? `${chemin.pct} % du chemin vers ${virgule(profil.poidsCibleKg)} kg. ` : ''}
        Poids de forme pour ta taille : entre {mini} et {maxi} kg
        {poids > maxi ? ' (repère général : perdre 5 % de son poids fait déjà du bien à la santé).' : poids >= mini ? ' : tu y es.' : '.'}
      </Texte>
    </Carte>
  );
}

export function CartePause({ modifie }: { modifie: boolean }) {
  const { profil, enregistrerProfil } = useStore();
  if (!profil || profil.poidsCibleKg >= profil.poidsKg) return null;
  const jour = aujourdhui();
  const active = enPause(profil, jour);
  const maintien = Math.round(depenseTotale(profil) / 10) * 10;
  const normal = objectifKcal({ ...profil, pause: undefined });

  const changer = (pause: { debut: string; fin: string } | undefined) => {
    enregistrerProfil({ ...profil, pause });
  };
  // Enregistrer la pause recharge le formulaire : on ne perd pas ce qui vient d'être tapé.
  const siPret = (action: () => void) => (modifie ? Alert.alert('Changements en cours', 'Enregistre d’abord ton profil, puis règle la pause.') : action());
  const arreter = () => {
    const debut = profil.pause!.debut;
    // Garder les jours déjà passés en pause : ils comptent dans le suivi et le prochain bilan.
    changer(debut < jour ? { debut, fin: decalerJour(jour, -1) } : undefined);
  };
  const lancer = (jours: number) =>
    Alert.alert(`Pause de ${jours} jours ?`, `Ton objectif passe de ${normal} à ${maintien} kcal par jour jusqu’au ${dateFr(decalerJour(jour, jours - 1))} inclus. Ensuite, il revient tout seul.`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Mettre en pause', onPress: () => changer({ debut: jour, fin: decalerJour(jour, jours - 1) }) },
    ]);

  return (
    <Carte accent={active ? C.cyan : undefined}>
      <Texte type="gras">🏖️ Pause fêtes ou vacances</Texte>
      {active ? (
        <>
          <Texte type="petit">
            Pause jusqu’au {dateFr(profil.pause!.fin)} inclus. Objectif : {maintien} kcal par jour, pour garder ton poids. Après, retour à {normal} kcal.
          </Texte>
          <Bouton titre="Reprendre maintenant" secondaire onPress={() => siPret(arreter)} />
        </>
      ) : (
        <>
          <Texte type="petit">Pendant la pause, tu manges de quoi garder ton poids ({maintien} kcal par jour), sans chercher à en perdre. Le bilan attend ton retour.</Texte>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[3, 7, 14].map((n) => (
              <View key={n} style={{ flex: 1 }}>
                <Bouton titre={`${n} jours`} secondaire onPress={() => siPret(() => lancer(n))} />
              </View>
            ))}
          </View>
        </>
      )}
    </Carte>
  );
}
