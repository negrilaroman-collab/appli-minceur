// Onglet « Bonus » du Sport : séances minutées, séances créées soi-même, autres activités, tous les exercices.
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { CreerSeance } from '@/components/creer-seance';
import { LigneExercice } from '@/components/fiche-exercice';
import { Bouton, C, Carte, Champ, Choix, Repli, Segments, Texte } from '@/components/ui';
import { CATALOGUE, ZONES, type Zone } from '@/lib/catalogue';
import { BONUS, circuitDepuisPerso, minutesCircuit, type Circuit } from '@/lib/circuits';
import { ACTIVITES, dureeValide, kcalEffort } from '@/lib/journal-sport';
import { aujourdhui, useStore } from '@/lib/store';
import { decalerJour } from '@/lib/suivi';

const COULEUR_NIVEAU = { Doux: C.accent, Moyen: C.jaune, Intense: C.orange };

export function SportBonus({ poidsKg, onLancer }: { poidsKg: number; onLancer: (c: Circuit) => void }) {
  const { circuitsPerso, supprimerCircuit } = useStore();
  const [creation, setCreation] = useState(false);
  const [zone, setZone] = useState<Zone>('bas');

  return (
    <>
      <Texte type="label">SÉANCES MINUTÉES, SANS MATÉRIEL</Texte>
      <View style={{ gap: 8 }}>
        {BONUS.map((c) => (
          <LigneCircuit key={c.id} circuit={c} onPress={() => onLancer(c)} />
        ))}
      </View>

      <Texte type="label">MES SÉANCES</Texte>
      <View style={{ gap: 8 }}>
        {(circuitsPerso ?? []).map((p) => (
          <LigneCircuit
            key={p.id}
            circuit={circuitDepuisPerso(p)}
            onPress={() => onLancer(circuitDepuisPerso(p))}
            onSupprimer={() =>
              Alert.alert('Supprimer cette séance ?', p.titre, [
                { text: 'Annuler', style: 'cancel' },
                { text: 'Supprimer', style: 'destructive', onPress: () => supprimerCircuit(p.id) },
              ])
            }
          />
        ))}
        <Bouton titre="+ Créer ma séance" secondaire onPress={() => setCreation(true)} />
      </View>

      <NoterActivite poidsKg={poidsKg} />

      <Repli icone="📖" titre="Tous les exercices" resume={`${Object.keys(CATALOGUE).length} animés`}>
        <Carte>
          <Choix valeur={zone} onChange={setZone} options={ZONES} />
          {Object.entries(CATALOGUE)
            .filter(([, f]) => f.zone === zone)
            .map(([nom, f]) => (
              <LigneExercice key={nom} nom={nom} detail={[f.muscles, f.materiel === 'rien' ? 'sans matériel' : f.materiel === 'halteres' ? 'haltères' : 'salle'].join(' · ')} />
            ))}
        </Carte>
      </Repli>

      {creation && <CreerSeance onFermer={() => setCreation(false)} />}
    </>
  );
}

function LigneCircuit({ circuit: c, onPress, onSupprimer }: { circuit: Circuit; onPress: () => void; onSupprimer?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.backgroundElement, borderRadius: 18, borderWidth: 1, borderColor: C.bordure }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Lancer ${c.titre}`}
        onPress={onPress}
        style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, opacity: pressed ? 0.7 : 1 })}>
        <Texte style={{ fontSize: 24, lineHeight: 30 }}>{c.icone}</Texte>
        <View style={{ flex: 1 }}>
          <Texte type="gras">{c.titre}</Texte>
          <Texte type="petit">{c.detail}</Texte>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Texte type="gras">{minutesCircuit(c)} min</Texte>
          {onSupprimer ? null : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: COULEUR_NIVEAU[c.niveau] }} />
              <Texte type="petit">{c.niveau}</Texte>
            </View>
          )}
        </View>
      </Pressable>
      {onSupprimer && (
        <Pressable onPress={onSupprimer} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Supprimer ${c.titre}`} style={{ padding: 14 }}>
          <Texte type="gras" couleur={C.textSecondary}>
            ✕
          </Texte>
        </Pressable>
      )}
    </View>
  );
}

function NoterActivite({ poidsKg }: { poidsKg: number }) {
  const { noterSeance } = useStore();
  const [activite, setActivite] = useState(ACTIVITES[0].valeur);
  const [duree, setDuree] = useState('30');
  const [jour, setJour] = useState<'0' | '1'>('0');
  const [ajoutee, setAjoutee] = useState<string | null>(null);
  const a = ACTIVITES.find((x) => x.valeur === activite)!;
  const minutes = Math.round(Number(duree.replace(',', '.')));
  const kcal = dureeValide(minutes) ? kcalEffort(a.met, poidsKg, minutes) : 0;

  const ajouter = () => {
    if (!dureeValide(minutes)) return Alert.alert('Durée', 'Entre une durée en minutes, par exemple 45.');
    noterSeance({ date: decalerJour(aujourdhui(), -Number(jour)), titre: a.valeur, type: 'activite', dureeMin: minutes, kcal });
    setAjoutee(`${a.icone} ${a.valeur}, ${minutes} min : ajouté ✓`);
  };

  return (
    <Carte>
      <Texte type="label">J’AI FAIT UN AUTRE SPORT</Texte>
      <Choix valeur={activite} onChange={(v) => { setActivite(v); setAjoutee(null); }} options={ACTIVITES.map((x) => ({ valeur: x.valeur, texte: `${x.icone} ${x.valeur}` }))} />
      <Segments valeur={jour} onChange={(v) => { setJour(v); setAjoutee(null); }} options={[{ valeur: '0', texte: 'Aujourd’hui' }, { valeur: '1', texte: 'Hier' }]} />
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Champ libelle="DURÉE (MIN)" keyboardType="number-pad" value={duree} onChangeText={(v) => { setDuree(v); setAjoutee(null); }} placeholder="30" />
        </View>
        <Bouton titre="Ajouter" onPress={ajouter} />
      </View>
      {ajoutee ? (
        <Texte type="gras" couleur={C.accent}>
          {ajoutee}
        </Texte>
      ) : (
        <Texte type="petit">
          Environ {kcal} kcal dépensées. Pas besoin de manger plus : ton objectif du jour compte déjà ton activité habituelle.
        </Texte>
      )}
    </Carte>
  );
}
