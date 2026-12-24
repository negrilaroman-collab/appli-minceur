// Créer sa propre séance minutée : on choisit les exercices, le temps d'effort, le repos et le nombre de tours.
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';

import { Bouton, C, Champ, Choix, Texte } from '@/components/ui';
import { CATALOGUE, faisable, ZONES, type Zone } from '@/lib/catalogue';
import { circuitDepuisPerso, minutesCircuit } from '@/lib/circuits';
import { useStore } from '@/lib/store';

const MAX = 12;
const enOptions = (valeurs: number[], unite: string) => valeurs.map((v) => ({ valeur: String(v), texte: `${v}${unite}` }));

export function CreerSeance({ onFermer }: { onFermer: () => void }) {
  const { profil, enregistrerCircuit } = useStore();
  const [titre, setTitre] = useState('');
  const [exercices, setExercices] = useState<string[]>([]);
  const [zone, setZone] = useState<Zone>('bas');
  const [effort, setEffort] = useState('30');
  const [repos, setRepos] = useState('15');
  const [tours, setTours] = useState('3');

  const perso = { titre: titre.trim() || 'Ma séance', exercices, effortS: Number(effort), reposS: Number(repos), tours: Number(tours) };
  const proposes = Object.keys(CATALOGUE).filter((n) => CATALOGUE[n].zone === zone && faisable(n, profil?.lieuSport ?? 'maison'));
  const ajouter = (n: string) =>
    exercices.length >= MAX ? Alert.alert('Séance bien remplie', `${MAX} exercices au plus : ajoute plutôt des tours.`) : setExercices([...exercices, n]);

  return (
    <Modal visible animationType="slide" onRequestClose={onFermer}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.background }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 44, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Texte type="chiffre">Créer ma séance</Texte>
            <Pressable onPress={onFermer} hitSlop={10} accessibilityRole="button">
              <Texte type="gras" couleur={C.textSecondary}>
                ✕ Fermer
              </Texte>
            </Pressable>
          </View>
          <Champ libelle="NOM" value={titre} onChangeText={setTitre} placeholder="Ex. Express du matin" maxLength={30} />

          <Choix libelle="AJOUTE DES EXERCICES" valeur={zone} onChange={setZone} options={ZONES} />
          <View style={{ gap: 6 }}>
            {proposes.map((n) => (
              <Pressable
                key={n}
                accessibilityRole="button"
                accessibilityLabel={`Ajouter ${n}`}
                onPress={() => ajouter(n)}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.backgroundElement, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flex: 1 }}>
                  <Texte type="gras">{n}</Texte>
                  <Texte type="petit">{CATALOGUE[n].muscles}</Texte>
                </View>
                <Texte type="chiffre" couleur={C.accent}>
                  +
                </Texte>
              </Pressable>
            ))}
          </View>

          <Texte type="label">MA SÉANCE ({exercices.length})</Texte>
          {exercices.length === 0 ? (
            <Texte type="petit">Touche un exercice au-dessus pour l’ajouter. Tu peux mettre le même deux fois.</Texte>
          ) : (
            exercices.map((n, i) => (
              <View key={`${n}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Texte type="gras" couleur={C.orange}>
                  {i + 1}
                </Texte>
                <View style={{ flex: 1 }}>
                  <Texte>{n}</Texte>
                </View>
                <Pressable onPress={() => setExercices(exercices.filter((_, j) => j !== i))} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Retirer ${n}`}>
                  <Texte type="gras" couleur={C.textSecondary}>
                    ✕
                  </Texte>
                </Pressable>
              </View>
            ))
          )}

          <Choix libelle="EFFORT PAR EXERCICE" valeur={effort} onChange={setEffort} options={enOptions([20, 30, 40, 60], ' s')} />
          <Choix libelle="REPOS ENTRE DEUX" valeur={repos} onChange={setRepos} options={enOptions([10, 15, 20, 30, 45], ' s')} />
          <Choix libelle="NOMBRE DE TOURS" valeur={tours} onChange={setTours} options={enOptions([1, 2, 3, 4, 5], '')} />

          <Bouton
            titre={exercices.length ? `Enregistrer · ${minutesCircuit(circuitDepuisPerso({ ...perso, id: '' }))} min` : 'Enregistrer'}
            desactive={!exercices.length}
            onPress={() => {
              enregistrerCircuit(perso);
              onFermer();
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
