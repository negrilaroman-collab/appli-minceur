// « Mes recettes maison » (Repas → Aliments) : créer un plat avec ses ingrédients, puis noter sa part en deux gestes.
import { useRef, useState, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import type { ActionAnnulable } from '@/components/bandeau-annuler';
import { LigneIngredient } from '@/components/ligne-ingredient';
import { QUANTITES } from '@/components/portion-repas';
import { RechercheAliments } from '@/components/recherche-aliments';
import { Bouton, C, Carte, Champ, Segments, Texte } from '@/components/ui';
import { ALIMENTS, type Aliment, type Ingredient } from '@/lib/aliments';
import { demarrerAnalyse, ErreurAnalyse } from '@/lib/ia';
import { alimentEstime, alimentProduit, INGREDIENTS_CUISINE, manqueRecette, partRecette, poidsRecette, type Recette } from '@/lib/recettes';
import type { RepasFavori } from '@/lib/repas-rapides';
import { useStore } from '@/lib/store';

const VISIBLES = 4;
const nombre = (t: string) => Math.max(0, Number(t.replace(',', '.')) || 0);
const texteParts = (n: number) => `${String(n).replace('.', ',')} part${n >= 2 ? 's' : ''}`;

type Fenetre = { type: 'part'; recette: Recette } | { type: 'editer'; recette: Recette | null };

export function RecettesMaison({
  detail,
  onValider,
  onSupprimee,
}: {
  /** Où la part va être rangée, ex. « au déjeuner, hier ». */
  detail: string;
  onValider: (r: RepasFavori) => void;
  onSupprimee: (a: ActionAnnulable) => void;
}) {
  const { recettesMaison: recettes = [], enregistrerRecette, supprimerRecette } = useStore();
  const [fenetre, setFenetre] = useState<Fenetre | null>(null);
  const [toutes, setToutes] = useState(false);
  const fermer = () => setFenetre(null);

  return (
    <Carte>
      <Texte type="gras">🥘 Mes recettes maison</Texte>
      {recettes.length === 0 && <Texte type="petit">Un plat que tu refais souvent ? Entre ses ingrédients une seule fois. Ensuite, tu notes ta part en deux gestes.</Texte>}
      {(toutes ? recettes : recettes.slice(0, VISIBLES)).map((r) => (
        <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: C.bordure }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Manger ${r.nom}`} onPress={() => setFenetre({ type: 'part', recette: r })} style={({ pressed }) => ({ flex: 1, minHeight: 48, paddingVertical: 6, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
            <Texte type="gras" style={{ fontSize: 15 }}>
              {r.nom}
            </Texte>
            <Texte type="petit">
              {partRecette(r, { parts: 1 }).kcal} kcal la part · {texteParts(r.parts)}
            </Texte>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Modifier la recette ${r.nom}`} onPress={() => setFenetre({ type: 'editer', recette: r })} style={{ width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Texte couleur={C.textSecondary}>✎</Texte>
          </Pressable>
        </View>
      ))}
      {recettes.length > VISIBLES && (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setToutes(!toutes)}>
          <Texte type="gras" couleur={C.accent}>
            {toutes ? 'Voir moins' : `Voir mes ${recettes.length} recettes`}
          </Texte>
        </Pressable>
      )}
      <Bouton titre="+ Créer une recette" secondaire onPress={() => setFenetre({ type: 'editer', recette: null })} />
      {fenetre?.type === 'part' && (
        <MaPart
          recette={fenetre.recette}
          detail={detail}
          onFermer={fermer}
          onAjouter={(r) => {
            onValider(r);
            fermer();
          }}
        />
      )}
      {fenetre?.type === 'editer' && (
        <Editeur
          recette={fenetre.recette}
          onFermer={fermer}
          onEnregistrer={(r) => {
            enregistrerRecette(r);
            fermer();
          }}
          onSupprimer={(r) => {
            supprimerRecette(r.id);
            onSupprimee({ texte: `Recette supprimée : ${r.nom}`, annuler: () => enregistrerRecette(r) });
            fermer();
          }}
        />
      )}
    </Carte>
  );
}

function Feuille({ titre, onFermer, children, pied, defilement }: { titre: string; onFermer: () => void; children: ReactNode; pied: ReactNode; defilement?: Ref<ScrollViewInstance> }) {
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onFermer}>
      {/* Sur Android aussi : sans ça, le clavier recouvre les champs et les boutons de la fenêtre. */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Pressable style={{ flex: 1 }} onPress={onFermer} accessibilityLabel="Fermer" />
        <View style={{ backgroundColor: C.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderColor: C.bordure, borderWidth: 1, maxHeight: '92%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingTop: 16 }}>
            <Texte type="gras" style={{ fontSize: 20, flex: 1 }}>
              {titre}
            </Texte>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer la fenêtre" onPress={onFermer} hitSlop={10} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.backgroundSelected }}>
              <Texte type="gras">✕</Texte>
            </Pressable>
          </View>
          <ScrollView ref={defilement} style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 20, paddingTop: 12, gap: 12 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {/* Toujours visible, sans avoir à défiler. */}
          <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 10, borderTopWidth: 1, borderTopColor: C.bordure }}>{pied}</View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function MaPart({ recette, detail, onFermer, onAjouter }: { recette: Recette; detail: string; onFermer: () => void; onAjouter: (r: RepasFavori) => void }) {
  const [unite, setUnite] = useState<'parts' | 'grammes'>('parts');
  const [parts, setParts] = useState('1');
  const [grammes, setGrammes] = useState(String(Math.round(poidsRecette(recette) / recette.parts)));
  const r = partRecette(recette, unite === 'parts' ? { parts: Number(parts) } : { grammes: Math.round(nombre(grammes)) });
  return (
    <Feuille titre={recette.nom} onFermer={onFermer} pied={<Bouton titre={`Ajouter ${r.kcal} kcal`} desactive={r.kcal === 0} onPress={() => onAjouter(r)} />}>
      <Texte type="petit">
        {detail} · P {r.proteinesG} g · G {r.glucidesG} g · L {r.lipidesG} g
      </Texte>
      <Segments
        valeur={unite}
        onChange={setUnite}
        options={[
          { valeur: 'parts', texte: 'En parts' },
          { valeur: 'grammes', texte: 'Au poids' },
        ]}
      />
      {unite === 'parts' ? (
        <Segments valeur={parts} onChange={setParts} options={QUANTITES} />
      ) : (
        <>
          <Champ libelle="POIDS DANS TON ASSIETTE (G)" accessibilityLabel="Poids dans ton assiette" keyboardType="number-pad" value={grammes} onChangeText={(t) => setGrammes(t.replace(/\D/g, '').slice(0, 4))} selectTextOnFocus />
          {!recette.poidsCuitG && <Texte type="petit">Plus juste si tu indiques le poids du plat cuit dans la recette (✎) : en cuisant, l’eau s’évapore.</Texte>}
        </>
      )}
    </Feuille>
  );
}

function Editeur({
  recette,
  onFermer,
  onEnregistrer,
  onSupprimer,
}: {
  recette: Recette | null;
  onFermer: () => void;
  onEnregistrer: (r: Omit<Recette, 'id'> & { id?: string }) => void;
  onSupprimer: (r: Recette) => void;
}) {
  const { produitsScannes = [] } = useStore();
  const [nom, setNom] = useState(recette?.nom ?? '');
  const [parts, setParts] = useState(String(recette?.parts ?? 4));
  const [poidsCuit, setPoidsCuit] = useState(recette?.poidsCuitG ? String(recette.poidsCuitG) : '');
  const [depart] = useState<Ingredient[]>(recette?.ingredients ?? []);
  const [ingredients, setIngredients] = useState(depart);
  const [erreur, setErreur] = useState('');
  const [ia, setIa] = useState<{ enCours: boolean; message?: string }>({ enCours: false });
  const [recherche, setRecherche] = useState(0); // change pour vider la recherche
  const page = useRef<ScrollViewInstance>(null);

  const poids = Math.round(nombre(poidsCuit));
  const brouillon = { ...(recette ? { id: recette.id } : {}), nom, parts: nombre(parts), ingredients, ...(poids ? { poidsCuitG: poids } : {}) };
  const manque = manqueRecette(brouillon);
  const part = brouillon.parts > 0 ? partRecette({ id: '', ...brouillon }, { parts: 1 }) : null;
  const change = nom !== (recette?.nom ?? '') || brouillon.parts !== (recette?.parts ?? 4) || poids !== (recette?.poidsCuitG ?? 0) || ingredients !== depart;

  // Le même ingrédient choisi deux fois : on augmente sa quantité.
  const ajouter = (aliment: Aliment) => {
    setErreur('');
    setIngredients((l) =>
      l.some((x) => x.aliment.nom === aliment.nom) ? l.map((x) => (x.aliment.nom === aliment.nom ? { ...x, grammes: x.grammes + aliment.poids } : x)) : [...l, { aliment, grammes: aliment.poids }],
    );
  };
  const demanderIA = async (texte: string) => {
    setIa({ enCours: true });
    try {
      const { analyse } = await demarrerAnalyse(null, `${texte}. (C'est un ingrédient pour une recette. Réponds avec cet ingrédient seulement. Ne pose pas de question.)`);
      if (!analyse.aliments.length) return setIa({ enCours: false, message: analyse.remarque || `Je ne connais pas « ${texte} ».` });
      analyse.aliments.map(alimentEstime).forEach(ajouter);
      setIa({ enCours: false });
      setRecherche((n) => n + 1);
    } catch (e) {
      setIa({ enCours: false, message: e instanceof ErreurAnalyse ? e.message : 'Erreur inattendue, réessaie.' });
    }
  };
  const fermer = () => {
    if (!change) return onFermer();
    Alert.alert('Quitter sans enregistrer ?', 'Ce que tu viens de remplir sera perdu.', [
      { text: 'Continuer la recette', style: 'cancel' },
      { text: 'Quitter', style: 'destructive', onPress: onFermer },
    ]);
  };

  return (
    <Feuille
      titre={recette ? 'Modifier la recette' : 'Nouvelle recette'}
      defilement={page}
      onFermer={fermer}
      pied={
        <>
          {part && part.kcal > 0 ? (
            <Texte type="petit" style={{ textAlign: 'center' }}>
              <Texte type="gras" couleur={C.accent}>
                1 part = {part.kcal} kcal
              </Texte>
              {` · P ${part.proteinesG} g · G ${part.glucidesG} g · L ${part.lipidesG} g`}
            </Texte>
          ) : null}
          {erreur ? (
            <Texte type="petit" couleur={C.orange}>
              {erreur}
            </Texte>
          ) : null}
          <Bouton titre="Enregistrer la recette" onPress={() => (manque ? setErreur(manque) : onEnregistrer(brouillon))} />
          {recette && (
            <Pressable accessibilityRole="button" onPress={() => onSupprimer(recette)} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }}>
              <Texte type="gras" couleur={C.danger}>
                Supprimer cette recette
              </Texte>
            </Pressable>
          )}
        </>
      }>
      <Champ libelle="NOM DU PLAT" accessibilityLabel="Nom du plat" placeholder="Chili maison" value={nom} onChangeText={(t) => { setNom(t); setErreur(''); }} maxLength={50} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Champ libelle="NOMBRE DE PARTS" accessibilityLabel="Nombre de parts" keyboardType="decimal-pad" value={parts} onChangeText={(t) => { setParts(t); setErreur(''); }} selectTextOnFocus />
        </View>
        <View style={{ flex: 1 }}>
          <Champ libelle="PLAT CUIT (G)" accessibilityLabel="Poids du plat cuit" placeholder="Facultatif" keyboardType="number-pad" value={poidsCuit} onChangeText={(t) => setPoidsCuit(t.replace(/\D/g, '').slice(0, 5))} selectTextOnFocus />
        </View>
      </View>
      <Texte type="label">INGRÉDIENTS DE TOUT LE PLAT</Texte>
      {ingredients.map((x, i) => (
        <LigneIngredient
          key={x.aliment.nom}
          ingredient={x}
          onChange={(n) => setIngredients(ingredients.map((y, j) => (j === i ? n : y)))}
          onRetirer={() => setIngredients(ingredients.filter((_, j) => j !== i))}
        />
      ))}
      <Texte type="petit">Cru ou cuit : choisis l’aliment tel que tu le pèses. Tes produits scannés sont dans la recherche. N’oublie pas l’huile.</Texte>
      <RechercheAliments key={recherche} liste={[...produitsScannes.map(alimentProduit), ...INGREDIENTS_CUISINE, ...ALIMENTS]} onChoisir={ajouter} onAutre={ia.enCours ? undefined : demanderIA} onResultats={(y) => page.current?.scrollTo({ y: y - 8, animated: true })} />
      {ia.enCours && <ActivityIndicator color={C.accent} />}
      {ia.message ? (
        <Texte type="petit" couleur={C.orange}>
          {ia.message}
        </Texte>
      ) : null}
      {recette && <Texte type="petit">Les repas déjà notés avec cette recette ne changent pas.</Texte>}
    </Feuille>
  );
}
