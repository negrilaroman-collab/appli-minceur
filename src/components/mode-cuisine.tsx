// Mode cuisine : une recette étape par étape, en gros caractères, écran allumé et minuteur.
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Bouton, C, Texte } from '@/components/ui';
import { dureeEtape } from '@/lib/courses';
import { useEcranAllume } from '@/lib/ecran-allume';
import { formatMinuteur } from '@/lib/exercices';
import type { RepasPlanifie } from '@/lib/planning';
import { preparerSignal, signaler } from '@/lib/signal';

export function ModeCuisine({ recette, onFermer }: { recette: RepasPlanifie | null; onFermer: () => void }) {
  if (!recette) return null;
  return (
    <Modal visible animationType="slide" onRequestClose={onFermer}>
      <Cuisine recette={recette} onFermer={onFermer} />
    </Modal>
  );
}

function Cuisine({ recette, onFermer }: { recette: RepasPlanifie; onFermer: () => void }) {
  useEcranAllume();
  // Page 0 : les ingrédients à sortir. Ensuite, une page par étape.
  const [page, setPage] = useState(0);
  const [sortis, setSortis] = useState<number[]>([]);
  // Le minuteur continue quand on passe à l'étape suivante.
  const [fin, setFin] = useState<number | null>(null);
  const [reste, setReste] = useState(0);
  const [sonne, setSonne] = useState(false);

  useEffect(() => {
    if (fin === null) return;
    const id = setInterval(() => {
      const r = (fin - Date.now()) / 1000;
      if (r <= 0) {
        setFin(null);
        setSonne(true);
        signaler('fin');
      } else setReste(r);
    }, 250);
    return () => clearInterval(id);
  }, [fin]);

  const lancer = (secondes: number) => {
    preparerSignal();
    setSonne(false);
    setReste(secondes);
    setFin(Date.now() + secondes * 1000);
  };

  const derniere = page === recette.etapes.length;
  const etape = recette.etapes[page - 1];
  const duree = etape ? dureeEtape(etape) : undefined;
  const personnes = recette.personnes ?? 1;

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Texte type="label" couleur={C.accent}>
              {page === 0 ? 'À SORTIR' : `ÉTAPE ${page} SUR ${recette.etapes.length}`}
            </Texte>
            <Texte type="gras">{recette.nom}</Texte>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Quitter la recette" onPress={onFermer} hitSlop={10} style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: C.backgroundSelected }}>
            <Texte type="gras">✕</Texte>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 4, paddingHorizontal: 16 }}>
          {[0, ...recette.etapes.map((_, i) => i + 1)].map((i) => (
            <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= page ? C.accent : C.backgroundSelected }} />
          ))}
        </View>

        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: page === 0 ? 'flex-start' : 'center', padding: 24, gap: 20 }}>
          {page === 0 ? (
            <>
              <Texte type="petit">{personnes > 1 ? `Quantités pour ${personnes} personnes.` : 'Quantités pour 1 personne.'} Touche ce que tu as sorti.</Texte>
              {recette.ingredients.map((ing, i) => {
                const ok = sortis.includes(i);
                return (
                  <Pressable key={i} accessibilityRole="checkbox" aria-checked={ok} onPress={() => setSortis(ok ? sortis.filter((x) => x !== i) : [...sortis, i])}>
                    <Texte couleur={ok ? C.textSecondary : C.text} style={{ fontSize: 20, lineHeight: 28, textDecorationLine: ok ? 'line-through' : 'none' }}>
                      {ok ? '✓' : '•'} {ing}
                    </Texte>
                  </Pressable>
                );
              })}
            </>
          ) : (
            <>
              <Texte style={{ fontSize: 26, lineHeight: 37, fontWeight: '700' }}>{etape}</Texte>
              {duree !== undefined && fin === null && <Bouton titre={`⏱ Lancer ${formatMinuteur(duree)}`} secondaire onPress={() => lancer(duree)} />}
            </>
          )}
        </ScrollView>

        <View style={{ padding: 16, gap: 10 }}>
          {(fin !== null || sonne) && (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setFin(null);
                setSonne(false);
              }}
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.backgroundElement, borderColor: C.orange, borderWidth: 1, borderRadius: 16, padding: 14 }}>
              <Texte type="chiffre" couleur={C.orange}>
                {sonne ? '⏱ C’est prêt !' : `⏱ ${formatMinuteur(reste)}`}
              </Texte>
              <Texte type="petit">{sonne ? 'OK' : 'Arrêter'}</Texte>
            </Pressable>
          )}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {page > 0 && (
              <View style={{ flex: 1 }}>
                <Bouton titre="Retour" secondaire onPress={() => setPage(page - 1)} />
              </View>
            )}
            <View style={{ flex: 2 }}>
              <Bouton titre={derniere ? 'Terminé, bon appétit !' : page === 0 ? 'Commencer' : 'Étape suivante'} onPress={() => (derniere ? onFermer() : setPage(page + 1))} />
            </View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}
