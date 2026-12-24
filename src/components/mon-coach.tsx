// Fenêtre « Mon coach » : son ton, ce qu'il a retenu, et les réponses gardées.
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CopierPartager } from '@/components/coach-actions';
import { C, Carte, Champ, Choix, Texte } from '@/components/ui';
import { ajouterSouvenirs, basculerGardee, TONS } from '@/lib/coach-perso';
import { dateFr } from '@/lib/sauvegarde';
import { useStore } from '@/lib/store';

export function MonCoach({ visible, onFermer }: { visible: boolean; onFermer: () => void }) {
  const { coach, modifierCoach } = useStore();
  const [saisie, setSaisie] = useState('');
  const ton = coach?.ton ?? 'doux';
  const souvenirs = coach?.souvenirs ?? [];
  const gardees = coach?.gardees ?? [];

  const ajouter = () => {
    if (!saisie.trim()) return;
    modifierCoach((c) => ({ souvenirs: ajouterSouvenirs(c.souvenirs ?? [], [saisie]) }));
    setSaisie('');
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: C.background }}>
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingBottom: 8 }}>
            <Texte type="chiffre" style={{ flex: 1 }}>
              Mon coach
            </Texte>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer Mon coach" onPress={onFermer} hitSlop={10} style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: C.backgroundSelected }}>
              <Texte type="gras">✕</Texte>
            </Pressable>
          </View>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
              <Carte>
                <Choix libelle="SA FAÇON DE TE PARLER" options={TONS} valeur={ton} onChange={(v) => modifierCoach(() => ({ ton: v }))} />
                <Texte type="petit">{TONS.find((t) => t.valeur === ton)?.detail}</Texte>
              </Carte>

              <Carte>
                <Texte type="label">🧠 CE QU’IL RETIENT DE TOI</Texte>
                <Texte type="petit">Allergies, goûts, matériel, horaires. Il s’en sert dans ses réponses et dans tes menus, même après une nouvelle conversation.</Texte>
                {souvenirs.map((s) => (
                  <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Texte style={{ flex: 1 }}>• {s}</Texte>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Oublier ${s}`} onPress={() => modifierCoach((c) => ({ souvenirs: (c.souvenirs ?? []).filter((x) => x !== s) }))} hitSlop={8} style={{ padding: 6 }}>
                      <Texte type="petit">Oublier</Texte>
                    </Pressable>
                  </View>
                ))}
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Champ value={saisie} onChangeText={setSaisie} onSubmitEditing={ajouter} returnKeyType="done" maxLength={120} placeholder="Ex. j’ai un airfryer" accessibilityLabel="Chose à retenir" />
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel="Retenir" onPress={ajouter} style={{ width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: saisie.trim() ? C.accent : C.backgroundSelected }}>
                    <Texte type="gras" couleur={saisie.trim() ? C.accentText : C.textSecondary} style={{ fontSize: 22 }}>
                      +
                    </Texte>
                  </Pressable>
                </View>
              </Carte>

              <Texte type="label">📌 RÉPONSES GARDÉES</Texte>
              {!gardees.length && <Texte type="petit">Touche « 📌 Garder » sous une réponse du coach pour la retrouver ici.</Texte>}
              {gardees.map((g) => (
                <Carte key={g.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Texte type="petit">{dateFr(g.date)}</Texte>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        Alert.alert('Retirer cette réponse ?', 'Elle ne sera plus dans tes réponses gardées.', [
                          { text: 'Annuler', style: 'cancel' },
                          { text: 'Retirer', style: 'destructive', onPress: () => modifierCoach((c) => ({ gardees: basculerGardee(c.gardees ?? [], g) })) },
                        ])
                      }
                      hitSlop={8}>
                      <Texte type="petit">Retirer</Texte>
                    </Pressable>
                  </View>
                  <Texte selectionnable>{g.texte}</Texte>
                  <CopierPartager texte={g.texte} />
                </Carte>
              ))}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
