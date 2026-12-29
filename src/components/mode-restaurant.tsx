// Mode restaurant : on dit où on mange (ou on photographie / recopie la carte), le coach IA
// conseille quoi commander selon les kcal restantes, le régime et les allergies,
// puis on ajoute le plat choisi au journal en un geste.
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { Bouton, C, Champ, Choix, Segments, Texte } from '@/components/ui';
import { regimeComplet } from '@/lib/coach-perso';
import { ErreurAnalyse, lireCleApi } from '@/lib/ia-commun';
import { objectifMacros } from '@/lib/nutrition';
import { choisirImage } from '@/lib/photo';
import {
  demandeValide,
  demanderConseilRestaurant,
  depassement,
  kcalRestantes,
  MAX_PHOTOS_CARTE,
  pourJournal,
  type ConseilRestaurant,
  type ContexteRestaurant,
  type PlatConseille,
  type Portion,
} from '@/lib/restaurant';
import { aujourdhui, useStore, type Repas } from '@/lib/store';

type Moment = Exclude<Repas['moment'], 'boisson'>;
const MOMENTS: { valeur: Moment; texte: string }[] = [
  { valeur: 'petit-dej', texte: 'Petit-déj' },
  { valeur: 'dejeuner', texte: 'Déjeuner' },
  { valeur: 'diner', texte: 'Dîner' },
  { valeur: 'collation', texte: 'Collation' },
];
const LIEUX_RAPIDES = ['Fast-food', 'Pizzeria', 'Japonais', 'Kebab', 'Brasserie', 'Chinois', 'Indien', 'Boulangerie'];
const PORTIONS: { valeur: `${Portion}`; texte: string }[] = [
  { valeur: '1', texte: 'Tout' },
  { valeur: '0.75', texte: '3/4' },
  { valeur: '0.5', texte: 'La moitié' },
];

const momentRepas = (): Moment => {
  const h = new Date().getHours();
  if (h < 11) return 'petit-dej';
  if (h < 16) return 'dejeuner';
  return 'diner';
};

type Etape = { nom: 'saisie' } | { nom: 'attente' } | { nom: 'erreur'; message: string } | { nom: 'resultat'; conseil: ConseilRestaurant };

export function ModeRestaurant({ visible, onFermer }: { visible: boolean; onFermer: () => void }) {
  const { jour, profil, repas, restos = [], ajouterRepas, noterResto, coach } = useStore();
  const regime = regimeComplet(profil?.regime, coach?.souvenirs);
  const [etape, setEtape] = useState<Etape>({ nom: 'saisie' });
  const [lieu, setLieu] = useState('');
  const [carte, setCarte] = useState('');
  const [photos, setPhotos] = useState<{ uri: string; base64: string }[]>([]);
  const [erreurPhoto, setErreurPhoto] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);

  const obj = profil ? objectifMacros(profil, jour) : { kcal: 2000, proteinesG: 120 };
  const duJour = repas.filter((r) => r.date === jour);
  const contexte: ContexteRestaurant = {
    prenom: profil?.prenom,
    objectifKcal: obj.kcal,
    kcalMangees: duJour.reduce((s, r) => s + r.kcal, 0),
    proteinesG: obj.proteinesG,
    proteinesMangees: duJour.reduce((s, r) => s + r.proteinesG, 0),
    regime,
  };
  const reste = kcalRestantes(contexte);
  const demande = { lieu, carte, photos: photos.map((p) => p.base64) };

  const ajouterPhoto = async (camera: boolean) => {
    setErreurPhoto('');
    const r = await choisirImage(camera);
    if (!r) return;
    if ('erreur' in r) return setErreurPhoto(r.erreur);
    setPhotos((l) => [...l, r].slice(0, MAX_PHOTOS_CARTE));
  };

  const conseiller = async () => {
    if (!demandeValide(demande)) return;
    setEtape({ nom: 'attente' });
    try {
      const cle = await lireCleApi();
      if (!cle) throw new ErreurAnalyse('Ajoute ta clé Gemini gratuite dans l’onglet Profil pour utiliser l’IA.');
      const conseil = await demanderConseilRestaurant(cle, demande, contexte);
      setEtape({ nom: 'resultat', conseil });
      if (!LIEUX_RAPIDES.includes(lieu)) noterResto(lieu);
      scroll.current?.scrollTo({ y: 0, animated: false });
    } catch (e) {
      setEtape({ nom: 'erreur', message: e instanceof ErreurAnalyse ? e.message : 'Erreur inattendue, réessaie.' });
    }
  };

  const toutEffacer = () => {
    setLieu('');
    setCarte('');
    setPhotos([]);
    setErreurPhoto('');
    setEtape({ nom: 'saisie' });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onFermer}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Pressable style={{ flex: 1, minHeight: 40 }} onPress={onFermer} accessibilityLabel="Fermer" />
        <View style={{ backgroundColor: C.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderColor: C.bordure, borderWidth: 1, maxHeight: '94%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16 }}>
            <Texte type="gras" style={{ fontSize: 20 }}>
              🍽️ Mode restaurant
            </Texte>
            <Pressable onPress={onFermer} hitSlop={10} accessibilityLabel="Fermer le mode restaurant" style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.backgroundSelected }}>
              <Texte type="gras">✕</Texte>
            </Pressable>
          </View>
          <ScrollView ref={scroll} contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
            <Budget reste={reste} regime={regime} />

            {etape.nom === 'saisie' && (
              <>
                <Champ libelle="OÙ MANGES-TU ?" value={lieu} onChangeText={setLieu} placeholder="McDo, pizzeria, Chez Paulette, japonais…" />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {LIEUX_RAPIDES.map((l) => {
                    const actif = lieu === l;
                    return (
                      <Pressable key={l} onPress={() => setLieu(actif ? '' : l)} style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: actif ? C.accent : C.backgroundSelected }}>
                        <Texte type="petit" couleur={actif ? C.accentText : C.text}>
                          {l}
                        </Texte>
                      </Pressable>
                    );
                  })}
                </View>

                {restos.length > 0 && (
                  <View style={{ gap: 6 }}>
                    <Texte type="label">TES DERNIERS RESTAURANTS</Texte>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {restos.map((l) => (
                        <Pressable key={l} accessibilityRole="button" onPress={() => setLieu(l)} style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: C.orange, backgroundColor: lieu === l ? C.accent : C.backgroundElement }}>
                          <Texte type="petit" couleur={lieu === l ? C.accentText : C.text}>
                            {l}
                          </Texte>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}

                <Texte type="label">LA CARTE (FACULTATIF, MAIS PLUS PRÉCIS)</Texte>
                <Texte type="petit">Prends la carte en photo (jusqu’à {MAX_PHOTOS_CARTE} pages) ou recopie quelques plats.</Texte>
                {photos.length > 0 && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {photos.map((p, i) => (
                      <View key={p.uri}>
                        <Image source={{ uri: p.uri }} style={{ width: 84, height: 84, borderRadius: 12, backgroundColor: C.backgroundElement }} />
                        <Pressable
                          onPress={() => setPhotos((l) => l.filter((_, j) => j !== i))}
                          hitSlop={8}
                          accessibilityLabel="Retirer la photo"
                          style={{ position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.7)' }}>
                          <Texte type="petit" couleur={C.danger}>
                            ✕
                          </Texte>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}
                {photos.length < MAX_PHOTOS_CARTE && (
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Bouton titre="📷 Photo de la carte" secondaire onPress={() => ajouterPhoto(true)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Bouton titre="Galerie" secondaire onPress={() => ajouterPhoto(false)} />
                    </View>
                  </View>
                )}
                {erreurPhoto ? <Texte couleur={C.danger}>{erreurPhoto}</Texte> : null}
                <Champ
                  value={carte}
                  onChangeText={setCarte}
                  multiline
                  style={{ minHeight: 80, textAlignVertical: 'top' }}
                  placeholder={'ex. Burger maison frites\nSalade César\nTartare de bœuf'}
                />
                <Bouton titre="Conseille-moi" onPress={conseiller} desactive={!demandeValide(demande)} />
                {!demandeValide(demande) && <Texte type="petit">Indique au moins le lieu, une photo ou quelques plats.</Texte>}
              </>
            )}

            {etape.nom === 'attente' && (
              <View style={{ alignItems: 'center', gap: 10, paddingVertical: 30 }}>
                <ActivityIndicator color={C.accent} size="large" />
                <Texte type="petit">{photos.length ? 'Le coach lit la carte…' : 'Le coach choisit pour toi…'}</Texte>
              </View>
            )}

            {etape.nom === 'erreur' && (
              <>
                <Texte couleur={C.danger}>{etape.message}</Texte>
                {/clé/i.test(etape.message) ? (
                  <Bouton
                    titre="Aller au Profil pour ajouter la clé"
                    onPress={() => {
                      onFermer();
                      router.navigate({ pathname: '/profil', params: { cle: '1' } });
                    }}
                  />
                ) : (
                  <Bouton titre="Réessayer" onPress={conseiller} />
                )}
                <Bouton titre="Modifier ma demande" secondaire onPress={() => setEtape({ nom: 'saisie' })} />
              </>
            )}

            {etape.nom === 'resultat' && (
              <Resultat
                conseil={etape.conseil}
                reste={reste}
                onAjouter={(plat, moment, portion) => ajouterRepas({ date: aujourdhui(), moment, ...pourJournal(plat, portion) })}
                onModifier={() => setEtape({ nom: 'saisie' })}
                onNouvelle={toutEffacer}
              />
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Budget({ reste, regime }: { reste: number; regime?: string }) {
  return (
    <View style={{ backgroundColor: C.backgroundElement, borderColor: C.bordure, borderWidth: 1, borderRadius: 16, padding: 14, gap: 4 }}>
      {reste > 0 ? (
        <Texte>
          Il te reste <Texte type="gras" couleur={C.accent}>{reste} kcal</Texte> aujourd’hui.
        </Texte>
      ) : (
        <Texte>
          Tu as déjà atteint ton objectif du jour (<Texte type="gras" couleur={C.orange}>+{-reste} kcal</Texte>). On vise le plus léger, sans culpabiliser.
        </Texte>
      )}
      <Texte type="petit">{regime ? `Le coach tient compte de : ${regime}.` : 'Régime ou allergies ? Ajoute-les dans le Profil, le coach en tiendra compte.'}</Texte>
    </View>
  );
}

function Resultat({
  conseil,
  reste,
  onAjouter,
  onModifier,
  onNouvelle,
}: {
  conseil: ConseilRestaurant;
  reste: number;
  onAjouter: (plat: PlatConseille, moment: Moment, portion: Portion) => void;
  onModifier: () => void;
  onNouvelle: () => void;
}) {
  const [ouvert, setOuvert] = useState<number | null>(null);
  const [ajoutes, setAjoutes] = useState<Record<number, string>>({});
  const sections: { categorie: PlatConseille['categorie']; titre: string }[] = [
    { categorie: 'conseille', titre: 'MES CONSEILS' },
    { categorie: 'possible', titre: 'POSSIBLE AVEC UNE ASTUCE' },
    { categorie: 'eviter', titre: 'À ÉVITER' },
  ];

  return (
    <>
      {conseil.resume ? <Texte couleur={C.orange}>{conseil.resume}</Texte> : null}
      {conseil.plats.length === 0 && <Texte>Je n’ai pas trouvé de plats. Essaie avec une photo plus nette ou en recopiant la carte.</Texte>}
      {sections.map((s) => {
        const plats = conseil.plats.map((p, i) => ({ p, i })).filter(({ p }) => p.categorie === s.categorie);
        if (plats.length === 0) return null;
        return (
          <View key={s.categorie} style={{ gap: 10 }}>
            <Texte type="label" couleur={s.categorie === 'eviter' ? C.danger : s.categorie === 'conseille' ? C.accent : C.textSecondary}>
              {s.titre}
            </Texte>
            {plats.map(({ p, i }) => (
              <CartePlat
                key={i}
                plat={p}
                reste={reste}
                ouvert={ouvert === i}
                ajoute={ajoutes[i]}
                onOuvrir={() => setOuvert(ouvert === i ? null : i)}
                onValider={(moment, portion) => {
                  onAjouter(p, moment, portion);
                  setAjoutes((a) => ({ ...a, [i]: MOMENTS.find((m) => m.valeur === moment)?.texte.toLowerCase() ?? '' }));
                  setOuvert(null);
                }}
              />
            ))}
          </View>
        );
      })}
      <Texte type="petit">Les kcal sont des estimations de l’IA : en cas de doute, demande au serveur, surtout pour les allergies.</Texte>
      <Bouton titre="Modifier ma demande" secondaire onPress={onModifier} />
      <Bouton titre="Autre restaurant" secondaire onPress={onNouvelle} />
    </>
  );
}

function CartePlat({
  plat,
  reste,
  ouvert,
  ajoute,
  onOuvrir,
  onValider,
}: {
  plat: PlatConseille;
  reste: number;
  ouvert: boolean;
  ajoute?: string;
  onOuvrir: () => void;
  onValider: (moment: Moment, portion: Portion) => void;
}) {
  const [moment, setMoment] = useState<Moment>(momentRepas());
  const [portion, setPortion] = useState<`${Portion}`>('1');
  const ecart = depassement(plat, reste);
  const eviter = plat.categorie === 'eviter';

  return (
    <View style={{ backgroundColor: C.backgroundElement, borderColor: eviter ? C.bordure : plat.categorie === 'conseille' ? C.accent : C.bordure, borderWidth: 1, borderRadius: 16, padding: 14, gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <Texte type="gras" style={{ flex: 1 }}>
          {plat.nom}
        </Texte>
        <View style={{ alignItems: 'flex-end' }}>
          <Texte type="gras" couleur={eviter ? C.danger : C.accent}>
            {plat.kcal} kcal
          </Texte>
          {plat.kcalMax > plat.kcalMin && (
            <Texte type="petit">
              {plat.kcalMin}–{plat.kcalMax}
            </Texte>
          )}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
        <Texte type="petit" couleur={C.orange}>P {plat.proteinesG} g</Texte>
        <Texte type="petit" couleur={C.cyan}>G {plat.glucidesG} g</Texte>
        <Texte type="petit" couleur={C.jaune}>L {plat.lipidesG} g</Texte>
        {plat.kcal > 0 && !eviter && (
          <Texte type="petit" couleur={ecart <= 0 ? C.accent : C.orange}>
            {ecart <= 0 ? `✓ il te restera ${-ecart} kcal` : `+${ecart} kcal au-dessus`}
          </Texte>
        )}
      </View>
      {plat.alertes?.length ? <Texte couleur={C.orange}>⚠️ Contient peut-être : {plat.alertes.join(', ')}. Demande au serveur.</Texte> : null}
      {plat.pourquoi ? <Texte type="petit" couleur={C.text}>{plat.pourquoi}</Texte> : null}
      {plat.astuce ? <Texte type="petit">💡 {plat.astuce}</Texte> : null}

      {ajoute ? (
        <Texte type="gras" couleur={C.accent}>
          ✓ Ajouté au {ajoute}
        </Texte>
      ) : ouvert ? (
        <View style={{ gap: 10, marginTop: 6 }}>
          <Choix valeur={moment} onChange={setMoment} options={MOMENTS} />
          <Texte type="label">J’EN AI MANGÉ</Texte>
          <Segments valeur={portion} onChange={setPortion} options={PORTIONS} />
          <Bouton titre={`Ajouter ${pourJournal(plat, Number(portion) as Portion).kcal} kcal`} onPress={() => onValider(moment, Number(portion) as Portion)} />
        </View>
      ) : (
        <Pressable onPress={onOuvrir} style={{ alignSelf: 'flex-start', marginTop: 4, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: eviter ? C.backgroundSelected : C.accent }}>
          <Texte type="gras" couleur={eviter ? C.text : C.accentText} style={{ fontSize: 14 }}>
            {eviter ? 'Je l’ai pris quand même' : '+ Ajouter au repas'}
          </Texte>
        </Pressable>
      )}
    </View>
  );
}
