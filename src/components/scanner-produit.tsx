// Scan d'un code-barres → fiche produit Open Food Facts (kcal, Nutri-Score, NOVA, additifs,
// note « bon / moyen / à éviter ») → ajout au repas avec la quantité mangée.
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, View } from 'react-native';

import { Bouton, C, Carte, Champ, Texte } from '@/components/ui';
import { verifierAllergies } from '@/lib/allergies-produit';
import { regimeComplet } from '@/lib/coach-perso';
import { chercherProduit, ErreurProduit } from '@/lib/open-food-facts';
import { preparerLecteurCode } from '@/lib/lecteur-code';
import { evaluer, nettoyerCode, pourQuantite, TEXTE_NOTE, type Note, type Produit, type ResultatQuantite } from '@/lib/produit';
import { useStore } from '@/lib/store';

type Etape =
  | { nom: 'repos' }
  | { nom: 'camera' }
  | { nom: 'chargement'; code: string }
  | { nom: 'inconnu'; code: string }
  | { nom: 'erreur'; code: string; message: string }
  | { nom: 'fiche'; produit: Produit; grammes?: number };

const COULEUR_NOTE: Record<Note, string> = { bon: '#2BD67B', moyen: C.jaune, eviter: C.danger, inconnu: C.textSecondary };
const COULEUR_NUTRI = { a: '#038141', b: '#85BB2F', c: '#FECB02', d: '#EE8100', e: '#E63E11' } as const;
const TEXTE_NOVA = {
  1: 'Brut ou peu transformé',
  2: 'Ingrédient culinaire',
  3: 'Transformé',
  4: 'Ultra-transformé',
} as const;

const n = (s: string) => Math.max(0, Number(s.replace(',', '.')) || 0);

export function ScannerProduit({ reste, onValider, onManuel }: {
  /** kcal restantes aujourd'hui, null si on remplit un autre jour. */
  reste: number | null;
  onValider: (r: ResultatQuantite) => void;
  /** Ouvre la saisie à la main (produit introuvable). */
  onManuel: () => void;
}) {
  const { profil, coach, produitsScannes = [], noterProduit } = useStore();
  const [etape, setEtape] = useState<Etape>({ nom: 'repos' });
  const [saisie, setSaisie] = useState('');
  const [ajoute, setAjoute] = useState<string | null>(null);
  const [permission, demanderPermission] = useCameraPermissions();
  const lu = useRef(false);

  const chercher = async (code: string) => {
    setAjoute(null);
    setEtape({ nom: 'chargement', code });
    try {
      const produit = await chercherProduit(code);
      setEtape(produit ? { nom: 'fiche', produit } : { nom: 'inconnu', code });
    } catch (e) {
      // Pas de réseau : un produit déjà scanné reste utilisable.
      const garde = produitsScannes.find((x) => x.produit.code === code);
      if (garde) return setEtape({ nom: 'fiche', ...garde });
      setEtape({ nom: 'erreur', code, message: e instanceof ErreurProduit ? e.message : 'Erreur inattendue, réessaie.' });
    }
  };

  const ouvrirCamera = async () => {
    preparerLecteurCode();
    setAjoute(null);
    let ok = permission?.granted ?? false;
    if (!ok) ok = (await demanderPermission()).granted;
    if (!ok) {
      setEtape({ nom: 'erreur', code: '', message: 'L’appli n’a pas accès à la caméra. Autorise-la dans les réglages du téléphone, ou tape le code-barres à la main.' });
      return;
    }
    lu.current = false;
    setEtape({ nom: 'camera' });
  };

  const surCode = (r: BarcodeScanningResult) => {
    if (lu.current) return;
    const code = nettoyerCode(r.data);
    if (!code) return;
    lu.current = true;
    chercher(code);
  };

  const validerSaisie = () => {
    const code = nettoyerCode(saisie);
    if (code) chercher(code);
  };

  return (
    <Carte>
      {ajoute && etape.nom === 'repos' && (
        <Texte type="gras" couleur={C.accent}>
          ✓ Ajouté : {ajoute}
        </Texte>
      )}

      {etape.nom === 'repos' && (
        <>
          <Texte type="gras">Scanne un produit</Texte>
          <Texte type="petit">Vise le code-barres de l’emballage : je te donne les kcal et je te dis si c’est un bon produit.</Texte>
          <Bouton titre="📷 Scanner le code-barres" onPress={ouvrirCamera} />
          <Texte type="petit">Ou tape les chiffres sous le code-barres :</Texte>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Champ value={saisie} onChangeText={setSaisie} keyboardType="number-pad" placeholder="3017620422003" onSubmitEditing={validerSaisie} />
            </View>
            <Pressable
              onPress={validerSaisie}
              disabled={!nettoyerCode(saisie)}
              style={{ backgroundColor: C.backgroundSelected, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, opacity: nettoyerCode(saisie) ? 1 : 0.4 }}>
              <Texte type="gras">OK</Texte>
            </Pressable>
          </View>
          {produitsScannes.length > 0 && (
            <View style={{ gap: 6 }}>
              <Texte type="label">DÉJÀ SCANNÉS</Texte>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {produitsScannes.map((x) => (
                  <Pressable
                    key={x.produit.code}
                    accessibilityRole="button"
                    accessibilityLabel={`Revoir ${x.produit.nom}`}
                    onPress={() => {
                      setAjoute(null);
                      setEtape({ nom: 'fiche', ...x });
                    }}
                    style={{ backgroundColor: C.backgroundSelected, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, maxWidth: 200 }}>
                    <Texte type="gras" style={{ fontSize: 14 }}>
                      {x.produit.nom.length > 24 ? `${x.produit.nom.slice(0, 23)}…` : x.produit.nom}
                    </Texte>
                    <Texte type="petit" couleur={C.accent}>
                      {Math.round(x.grammes)} {x.produit.liquide ? 'ml' : 'g'} · {pourQuantite(x.produit, x.grammes).kcal} kcal
                    </Texte>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
        </>
      )}

      {etape.nom === 'camera' && (
        <>
          <View style={{ height: 240, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000' }}>
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
              onBarcodeScanned={surCode}
              onMountError={() => setEtape({ nom: 'erreur', code: '', message: 'La caméra ne s’ouvre pas. Ferme les autres applis qui l’utilisent et réessaie, ou tape le code-barres à la main.' })}
            />
            <View pointerEvents="none" style={{ position: 'absolute', left: '10%', right: '10%', top: '35%', height: '30%', borderWidth: 3, borderColor: C.accent, borderRadius: 12 }} />
          </View>
          <Texte type="petit">Place le code-barres dans le cadre vert, bien à plat et éclairé.</Texte>
          <Bouton titre="Annuler" secondaire onPress={() => setEtape({ nom: 'repos' })} />
        </>
      )}

      {etape.nom === 'chargement' && (
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 20 }}>
          <ActivityIndicator color={C.accent} size="large" />
          <Texte type="petit">Je cherche le produit {etape.code}…</Texte>
        </View>
      )}

      {etape.nom === 'inconnu' && (
        <>
          <Texte type="gras">Produit introuvable</Texte>
          <Texte type="petit">
            Le code {etape.code} n’est pas (encore) dans la base Open Food Facts, ou il manque ses kcal. Recopie son étiquette, ou prends-le en photo.
          </Texte>
          <Bouton titre="Recopier l’étiquette" onPress={onManuel} />
          <Bouton titre="Scanner un autre produit" secondaire onPress={ouvrirCamera} />
          <Bouton titre="Retour" secondaire onPress={() => setEtape({ nom: 'repos' })} />
        </>
      )}

      {etape.nom === 'erreur' && (
        <>
          <Texte couleur={C.danger}>{etape.message}</Texte>
          {etape.code ? <Bouton titre="Réessayer" onPress={() => chercher(etape.code)} /> : null}
          <Bouton titre="Retour" secondaire onPress={() => setEtape({ nom: 'repos' })} />
        </>
      )}

      {etape.nom === 'fiche' && (
        <Fiche
          key={etape.produit.code}
          produit={etape.produit}
          depart={etape.grammes}
          reste={reste}
          regime={regimeComplet(profil?.regime, coach?.souvenirs)}
          onAjouter={(r, grammes) => {
            onValider(r);
            noterProduit({ produit: etape.produit, grammes });
            setAjoute(`${r.nom} (${r.kcal} kcal)`);
            setSaisie('');
            setEtape({ nom: 'repos' });
          }}
          onAutre={ouvrirCamera}
          onFermer={() => setEtape({ nom: 'repos' })}
        />
      )}
    </Carte>
  );
}

function Fiche({ produit: p, depart, reste, regime, onAjouter, onAutre, onFermer }: { produit: Produit; depart?: number; reste: number | null; regime?: string; onAjouter: (r: ResultatQuantite, grammes: number) => void; onAutre: () => void; onFermer: () => void }) {
  const ev = evaluer(p);
  const unite = p.liquide ? 'ml' : 'g';
  const [grammes, setGrammes] = useState(String(depart ?? p.portionG ?? 100));
  const q = n(grammes);
  const r = pourQuantite(p, q);
  const couleur = COULEUR_NOTE[ev.note];

  const raccourcis = [...new Set([p.portionG, p.portionG ? p.portionG * 2 : null, 100].filter((x): x is number => !!x).map((x) => Math.round(x)))];

  return (
    <>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        {p.image ? (
          <Image source={{ uri: p.image }} style={{ width: 72, height: 72, borderRadius: 12, backgroundColor: '#fff' }} resizeMode="contain" />
        ) : (
          <View style={{ width: 72, height: 72, borderRadius: 12, backgroundColor: C.backgroundSelected, alignItems: 'center', justifyContent: 'center' }}>
            <Texte>🛒</Texte>
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Texte type="gras">{p.nom}</Texte>
          {p.marque ? <Texte type="petit">{p.marque}</Texte> : null}
        </View>
      </View>

      <Allergies produit={p} regime={regime} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.backgroundSelected, borderRadius: 16, padding: 12 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: couleur, alignItems: 'center', justifyContent: 'center' }}>
          <Texte type="gras" couleur={C.accentText} style={{ fontSize: 22 }}>
            {ev.score ?? '?'}
          </Texte>
          {ev.score !== null && (
            <Texte type="petit" couleur={C.accentText} style={{ fontSize: 10, marginTop: -4 }}>
              /100
            </Texte>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Texte type="gras" couleur={couleur} style={{ fontSize: 20 }}>
            {TEXTE_NOTE[ev.note]}
          </Texte>
          <Texte type="petit">
            {ev.note === 'inconnu' ? 'La base n’a pas le Nutri-Score de ce produit.' : 'Note calculée avec le Nutri-Score, les additifs et la transformation.'}
          </Texte>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Bloc titre={`KCAL / 100 ${unite}`} valeur={String(Math.round(p.kcal100g))} />
        {p.portionG ? <Bloc titre={`KCAL / PORTION`} valeur={String(Math.round((p.kcal100g * p.portionG) / 100))} detail={p.portionTexte ?? `${p.portionG} ${unite}`} /> : null}
      </View>
      <Texte type="petit">
        Pour 100 {unite} : P {fmt(p.proteines100g)} g · G {fmt(p.glucides100g)} g{p.sucres100g !== null ? ` (dont sucres ${fmt(p.sucres100g)} g)` : ''} · L {fmt(p.lipides100g)} g
        {p.sel100g !== null ? ` · sel ${fmt(p.sel100g)} g` : ''}
      </Texte>

      <View style={{ gap: 6 }}>
        <Texte type="label">NUTRI-SCORE</Texte>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {(['a', 'b', 'c', 'd', 'e'] as const).map((l) => {
            const actif = p.nutriScore === l;
            return (
              <View
                key={l}
                style={{ flex: 1, height: actif ? 38 : 28, alignSelf: 'center', borderRadius: 8, backgroundColor: COULEUR_NUTRI[l], opacity: p.nutriScore && !actif ? 0.3 : 1, alignItems: 'center', justifyContent: 'center', borderWidth: actif ? 2 : 0, borderColor: '#fff' }}>
                <Texte type="gras" couleur="#fff">
                  {l.toUpperCase()}
                </Texte>
              </View>
            );
          })}
        </View>
        {!p.nutriScore && <Texte type="petit">Non indiqué pour ce produit.</Texte>}
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Texte type="label">TRANSFORMATION (NOVA)</Texte>
        <Texte type="gras" couleur={p.nova === 4 ? C.danger : p.nova === 3 ? C.jaune : p.nova ? '#2BD67B' : C.textSecondary}>
          {p.nova ? `${p.nova} · ${TEXTE_NOVA[p.nova]}` : 'Inconnue'}
        </Texte>
      </View>

      {(ev.plus.length > 0 || ev.moins.length > 0) && (
        <View style={{ gap: 4 }}>
          {ev.moins.map((m) => (
            <Texte key={m} type="petit" couleur={C.danger}>
              ✗ {m}
            </Texte>
          ))}
          {ev.plus.map((m) => (
            <Texte key={m} type="petit" couleur="#2BD67B">
              ✓ {m}
            </Texte>
          ))}
        </View>
      )}

      <View style={{ gap: 4 }}>
        <Texte type="label">ADDITIFS ({p.additifs.length})</Texte>
        {p.additifs.length === 0 ? (
          <Texte type="petit">{p.ingredients ? 'Aucun additif.' : 'Inconnus : la base n’a pas la liste d’ingrédients.'}</Texte>
        ) : (
          <Texte type="petit">
            {p.additifs.map((a, i) => {
              const risque = ev.additifsRisque.find((x) => x.code === a);
              return (
                <Texte key={a} type="petit" couleur={risque ? C.danger : C.textSecondary}>
                  {i > 0 ? ', ' : ''}
                  {a}
                  {risque ? ` (${risque.nom}, à risque)` : ''}
                </Texte>
              );
            })}
          </Texte>
        )}
      </View>

      <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: C.bordure, paddingTop: 12 }}>
        <Texte type="label">COMBIEN TU EN MANGES ?</Texte>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {raccourcis.map((x) => {
            const actif = q === x;
            return (
              <Pressable
                key={x}
                onPress={() => setGrammes(String(x))}
                style={{ borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: actif ? C.accent : C.backgroundSelected }}>
                <Texte type="petit" couleur={actif ? C.accentText : C.text}>
                  {x === p.portionG ? `1 portion (${x} ${unite})` : x === (p.portionG ?? 0) * 2 ? `2 portions (${x} ${unite})` : `${x} ${unite}`}
                </Texte>
              </Pressable>
            );
          })}
        </View>
        <Champ libelle={`QUANTITÉ (${unite.toUpperCase()})`} keyboardType="number-pad" value={grammes} onChangeText={setGrammes} selectTextOnFocus />
        <View style={{ alignItems: 'center' }}>
          <Texte type="grosChiffre" couleur={C.accent}>
            {r.kcal}
          </Texte>
          <Texte type="label">KCAL POUR {Math.round(q)} {unite.toUpperCase()}</Texte>
          <View style={{ flexDirection: 'row', gap: 16, marginTop: 6 }}>
            <Texte type="petit" couleur={C.orange}>P {r.proteinesG} g</Texte>
            <Texte type="petit" couleur={C.cyan}>G {r.glucidesG} g</Texte>
            <Texte type="petit" couleur={C.jaune}>L {r.lipidesG} g</Texte>
          </View>
        </View>
        {reste !== null && q > 0 && (
          <Texte type="petit" couleur={reste >= r.kcal ? C.accent : C.orange} style={{ textAlign: 'center' }}>
            {reste >= r.kcal ? `Il te restera ${reste - r.kcal} kcal aujourd’hui.` : `Ça fait ${r.kcal - reste} kcal au-dessus de ton objectif du jour.`}
          </Texte>
        )}
        <Bouton titre="Ajouter au repas" desactive={q <= 0} onPress={() => onAjouter(r, q)} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Bouton titre="Autre produit" secondaire onPress={onAutre} />
          </View>
          <View style={{ flex: 1 }}>
            <Bouton titre="Fermer" secondaire onPress={onFermer} />
          </View>
        </View>
        <Pressable onPress={() => Linking.openURL(`https://fr.openfoodfacts.org/produit/${p.code}`)}>
          <Texte type="petit" couleur={C.textSecondary}>
            Données : Open Food Facts (base libre). Une erreur ? Touche ici pour voir la fiche.
          </Texte>
        </Pressable>
      </View>
    </>
  );
}

const fmt = (x: number) => (x >= 10 ? String(Math.round(x)) : String(Math.round(x * 10) / 10).replace('.', ','));

/** Compare la fiche avec « régime ou allergies » du Profil. */
function Allergies({ produit, regime }: { produit: Produit; regime?: string }) {
  const avis = verifierAllergies(produit, regime);
  if (!avis) return null;
  const { contient, traces, absent, inconnu } = avis;
  const alerte = contient.length > 0;
  const doute = traces.length > 0 || inconnu.length > 0;
  const reconnu = alerte || doute || absent.length > 0;
  const couleur = alerte ? C.danger : doute || !reconnu ? C.orange : C.bordure;
  return (
    <View style={{ borderWidth: 1, borderColor: couleur, borderRadius: 14, padding: 12, gap: 2 }}>
      {alerte && (
        <Texte type="gras" couleur={C.danger}>
          ⚠️ Contient : {contient.join(', ')}
        </Texte>
      )}
      {traces.length > 0 && (
        <Texte type="gras" couleur={C.orange}>
          Traces possibles : {traces.join(', ')}
        </Texte>
      )}
      {inconnu.length > 0 && <Texte couleur={C.orange}>À vérifier sur l’emballage : {inconnu.join(', ')}</Texte>}
      {absent.length > 0 && <Texte type="petit">Pas trouvé dans la fiche : {absent.join(', ')}</Texte>}
      <Texte type="petit">
        {reconnu ? `D’après ton Profil (« ${regime?.trim()} »).` : `Je ne sais pas vérifier « ${regime?.trim()} » tout seul.`} La base peut se tromper : en cas d’allergie, lis toujours l’emballage.
      </Texte>
    </View>
  );
}

function Bloc({ titre, valeur, detail }: { titre: string; valeur: string; detail?: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.backgroundSelected, borderRadius: 14, padding: 10, alignItems: 'center' }}>
      <Texte type="chiffre">{valeur}</Texte>
      <Texte type="label">{titre}</Texte>
      {detail ? <Texte type="petit">{detail}</Texte> : null}
    </View>
  );
}
