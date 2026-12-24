// Fenêtre pour corriger un repas déjà noté (quantité, nom, kcal, macros, moment, jour) ou le copier.
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from 'react-native';

import { QUANTITES } from '@/components/portion-repas';
import { Bouton, C, Champ, Choix, Segments, Texte } from '@/components/ui';
import { faireSuivre, memeNom, recalculerSansIA, type Valeur } from '@/lib/corriger-repas';
import { disponible } from '@/lib/essai';
import { demarrerAnalyse, ErreurAnalyse } from '@/lib/ia';
import { arrondirTotaux, totaux } from '@/lib/photo-logic';
import { multiplierRepas, type RepasFavori } from '@/lib/repas-rapides';
import { aujourdhui, type Repas } from '@/lib/store';
import { decalerJour } from '@/lib/suivi';

const n = (s: string) => Math.max(0, Number(s.replace(',', '.')) || 0);

type Valeurs = { depart: RepasFavori; base: RepasFavori; fixees: Valeur[] };

type Props = {
  repas: Repas | null;
  moments: { valeur: Repas['moment']; texte: string }[];
  onFermer: () => void;
  onEnregistrer: (id: string, changements: Omit<Repas, 'id'>) => void;
  /** Ajoute une copie, sans toucher au repas d'origine. */
  onDupliquer: (r: Omit<Repas, 'id'>) => void;
  onSupprimer: (id: string) => void;
};

export function ModifierRepas(props: Props) {
  if (!props.repas) return null;
  // La clé recrée le formulaire à chaque repas ouvert, avec ses valeurs de départ.
  return <Formulaire key={props.repas.id} {...props} repas={props.repas} />;
}

function Formulaire({
  repas,
  moments,
  onFermer,
  onEnregistrer,
  onDupliquer,
  onSupprimer,
}: Props & { repas: Repas }) {
  const [nom, setNom] = useState(repas.nom);
  // Le même nom pour une quantité de 1 (sans le « (×2) » ajouté ici).
  const [nomSeul, setNomSeul] = useState(repas.nom);
  const [moment, setMoment] = useState<Repas['moment']>(repas.moment);
  const [jour, setJour] = useState(repas.date);
  const [quantite, setQuantite] = useState('1');

  const complet = disponible('modifier-2'); // sinon : nom, kcal, macros et moment seulement, sans rien recalculer
  const auj = aujourdhui();
  const nomJour = (d: string) => (d === auj ? 'Aujourd’hui' : d === decalerJour(auj, -1) ? 'Hier' : new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }));
  const jours = [...new Set([auj, decalerJour(auj, -1), decalerJour(auj, -2), repas.date])].map((d) => ({ valeur: d, texte: nomJour(d) }));

  // Chiffres pour une quantité de 1. `depart` : dernières valeurs calculées ; `base` : les mêmes, corrections comprises ;
  // `fixees` : cases tapées à la main, plus jamais recalculées.
  const initial: Valeurs = { depart: repas, base: repas, fixees: [] };
  const [{ depart, base, fixees }, setValeurs] = useState(initial);
  // Ce qui est écrit dans les cases corrigées (peut être vide pendant la saisie).
  const [textes, setTextes] = useState<Partial<Record<Valeur, string>>>({});
  const [enCalcul, setEnCalcul] = useState(false);
  const [erreur, setErreur] = useState('');
  const [prevenu, setPrevenu] = useState(false);
  const demande = useRef(0);

  const q = Number(quantite);
  const total = (cle: Valeur) => Math.round(base[cle] * q);
  const kcalAvant = Math.round(repas.kcal * q);
  const nomChange = complet && !!nomSeul && !memeNom(nomSeul, depart.nom);
  const aChange = complet && (fixees.length > 0 || depart !== repas);

  const corriger = (cle: Valeur, texte: string) => {
    setTextes((t) => ({ ...t, [cle]: texte }));
    setValeurs((v) => ({
      depart: v.depart,
      base: complet ? faireSuivre(v.base, cle, n(texte) / q, v.depart, v.fixees) : { ...v.base, [cle]: n(texte) },
      fixees: v.fixees.includes(cle) ? v.fixees : [...v.fixees, cle],
    }));
  };
  const changerQuantite = (nouvelle: string) => {
    setQuantite(nouvelle);
    setNom(multiplierRepas({ ...base, nom: nomSeul }, Number(nouvelle)).nom);
    setTextes({});
  };
  const changerNom = (t: string) => {
    // Un calcul lancé pour l'ancien nom ne compte plus.
    demande.current++;
    setNom(t);
    setNomSeul((/ \(×[\d,]+\)$/.test(t) ? multiplierRepas({ ...base, nom: t }, 1 / q).nom : t).trim());
    setEnCalcul(false);
    setErreur('');
    setPrevenu(false);
  };

  // Nouvelles valeurs pour le nouveau nom : les cases tapées à la main restent, les autres suivent.
  const appliquer = (r: RepasFavori) =>
    setValeurs((v) => ({
      depart: r,
      base: v.fixees.reduce((x, cle, i) => faireSuivre(x, cle, v.base[cle], r, v.fixees.slice(0, i)), r),
      fixees: v.fixees,
    }));

  /** Le nom a changé : on recalcule sur le téléphone si possible, sinon avec l'IA. */
  const recalculer = async () => {
    if (!nomChange || enCalcul) return;
    const local = recalculerSansIA(depart, nomSeul);
    if (local) return appliquer(local);
    const numero = ++demande.current;
    setErreur('');
    setEnCalcul(true);
    try {
      const { analyse } = await demarrerAnalyse(
        null,
        `${nomSeul.replace(/ \(×[\d,]+\)$/, '')}. (Ce repas était noté « ${depart.nom} », ${Math.round(depart.kcal)} kcal, et je corrige son nom. Si je n'écris pas de poids, garde la même taille de portion. Ne pose pas de question.)`,
      );
      if (numero !== demande.current) return;
      const t = arrondirTotaux(totaux(analyse.aliments));
      if (!t.kcal) throw new ErreurAnalyse(analyse.remarque || `Je ne connais pas « ${nomSeul} ».`);
      appliquer({ nom: nomSeul, kcal: t.kcal, proteinesG: t.proteinesG, glucidesG: t.glucidesG, lipidesG: t.lipidesG });
    } catch (e) {
      if (numero !== demande.current) return;
      setErreur(`${e instanceof ErreurAnalyse ? e.message : 'Calcul impossible.'} Les valeurs n’ont pas changé : corrige-les si besoin.`);
      // On ne redemande pas pour ce nom.
      setValeurs((v) => ({ ...v, depart: { ...v.depart, nom: nomSeul } }));
    }
    setEnCalcul(false);
  };
  const remettre = () => {
    changerNom(multiplierRepas(repas, q).nom);
    setNomSeul(repas.nom);
    setValeurs(initial);
    setTextes({});
  };

  const valider = (suite: (r: Omit<Repas, 'id'>) => void) => {
    // Nom changé, valeurs pas encore recalculées : on les montre d'abord. Un second appui enregistre sans attendre.
    if ((nomChange || enCalcul) && !prevenu) {
      setPrevenu(true);
      recalculer();
      return;
    }
    if (!nom.trim() || total('kcal') === 0) {
      Alert.alert('Repas incomplet', 'Indique au moins un nom et les kcal.');
      return;
    }
    suite({ date: jour, nom: nom.trim(), moment, kcal: total('kcal'), proteinesG: total('proteinesG'), glucidesG: total('glucidesG'), lipidesG: total('lipidesG') });
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onFermer}>
      {/* Sur Android aussi : sans ça, le clavier recouvre les champs et les boutons de la fenêtre. */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Pressable style={{ flex: 1 }} onPress={onFermer} accessibilityLabel="Fermer" />
        <View style={{ backgroundColor: C.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderColor: C.bordure, borderWidth: 1, maxHeight: '90%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16 }}>
            <Texte type="gras" style={{ fontSize: 20 }}>
              Modifier le repas
            </Texte>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer sans enregistrer" onPress={onFermer} hitSlop={10} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.backgroundSelected }}>
              <Texte type="gras">✕</Texte>
            </Pressable>
          </View>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 20, paddingTop: 12, gap: 12 }} keyboardShouldPersistTaps="handled">
            <Champ libelle="ALIMENT OU PLAT" accessibilityLabel="ALIMENT OU PLAT" value={nom} onChangeText={changerNom} onBlur={recalculer} />
            {complet && (
              <>
                <Texte type="label">QUANTITÉ</Texte>
                <Segments valeur={quantite} onChange={changerQuantite} options={QUANTITES} />
              </>
            )}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(
                [
                  ['KCAL', 'kcal'],
                  ['PROT. (G)', 'proteinesG'],
                  ['GLUC. (G)', 'glucidesG'],
                  ['LIP. (G)', 'lipidesG'],
                ] as const
              ).map(([libelle, cle]) => (
                <View key={cle} style={{ flex: 1 }}>
                  <Champ libelle={libelle} accessibilityLabel={libelle} keyboardType="number-pad" value={textes[cle] ?? String(total(cle))} onChangeText={(t) => corriger(cle, t)} selectTextOnFocus style={{ paddingHorizontal: 10 }} />
                </View>
              ))}
            </View>
            {enCalcul ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <ActivityIndicator color={C.accent} />
                <Texte type="petit" style={{ flex: 1 }}>
                  Je recalcule les valeurs pour « {nomSeul} »…
                </Texte>
              </View>
            ) : erreur ? (
              <Texte type="petit" couleur={C.orange}>
                {erreur}
              </Texte>
            ) : aChange ? (
              <Texte type="petit">
                {fixees.length < 4 ? `Les autres valeurs ont suivi${total('kcal') !== kcalAvant ? ` : ${kcalAvant} → ${total('kcal')} kcal` : ''}. ` : ''}
                Pas correct ? Touche une case pour la corriger.
              </Texte>
            ) : null}
            {aChange && !enCalcul ? (
              <Pressable accessibilityRole="button" onPress={remettre} hitSlop={8}>
                <Texte type="gras" couleur={C.accent}>
                  Remettre comme avant
                </Texte>
              </Pressable>
            ) : null}
            <Choix libelle="MOMENT" valeur={moment} onChange={setMoment} options={moments} />
            {complet && <Choix libelle="JOUR" valeur={jour} onChange={setJour} options={jours} />}
          </ScrollView>
          {/* Toujours visible, sans avoir à défiler. */}
          <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 12, borderTopWidth: 1, borderTopColor: C.bordure }}>
            <Bouton titre={enCalcul && prevenu ? 'Enregistrer sans attendre' : 'Enregistrer'} onPress={() => valider((r) => onEnregistrer(repas.id, r))} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {complet && (
                <Pressable accessibilityRole="button" onPress={() => valider(onDupliquer)} hitSlop={8} style={{ paddingVertical: 8 }}>
                  <Texte type="gras">Ajouter une copie</Texte>
                </Pressable>
              )}
              <Pressable accessibilityRole="button" onPress={() => onSupprimer(repas.id)} hitSlop={8} style={{ paddingVertical: 8 }}>
                <Texte type="gras" couleur={C.danger}>
                  Supprimer ce repas
                </Texte>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
