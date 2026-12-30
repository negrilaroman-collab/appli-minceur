// Photos de progression : carte sur l'accueil + écran plein (album, ajout, comparaison avant/après).
// Les photos restent sur le téléphone : jamais envoyées à l'IA, jamais mises dans la sauvegarde.
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouton, C, Carte, Champ, Choix, Segments, Texte } from '@/components/ui';
import { partagerPhoto, prendrePhoto, supprimerFichierPhoto } from '@/lib/photos-fichiers';
import {
  ALBUM_VIDE,
  ANGLES,
  CADENCES,
  angleParDefaut,
  dateCourte,
  joursAvantProchaine,
  lireAlbum,
  lireDate,
  paireParDefaut,
  poidsALaDate,
  poidsPhoto,
  resumeComparaison,
  trierPhotos,
  type AlbumPhotos,
  type Angle,
  type Cadence,
  type PhotoProgression,
} from '@/lib/photos-progression';
import { mesureProche, signe, virgule } from '@/lib/progres';
import { stockageAlbum } from '@/lib/stockage-album';
import { useStore } from '@/lib/store';

const CLE = 'appli-minceur/photos-progression/v1';
const kg = (v: number | null) => (v === null ? '— kg' : `${v.toFixed(1).replace('.', ',')} kg`);
const nomAngle = (a: Angle) => ANGLES.find((x) => x.valeur === a)?.texte ?? a;

function useAlbum() {
  const [album, setAlbum] = useState<AlbumPhotos>(ALBUM_VIDE);
  const [pret, setPret] = useState(false);
  useEffect(() => {
    stockageAlbum.getItem(CLE)
      .then((brut) => {
        setAlbum(lireAlbum(brut));
        setPret(true);
      })
      .catch(() => {}); // lecture ratée : la carte reste cachée, sinon la photo suivante effacerait l'album
  }, []);
  const changer = (f: (a: AlbumPhotos) => AlbumPhotos) =>
    setAlbum((a) => {
      const suivant = f(a);
      stockageAlbum.setItem(CLE, JSON.stringify(suivant)).catch(() => {});
      return suivant;
    });
  return { album, pret, changer };
}

type Vue = { nom: 'album' } | { nom: 'ajout'; uri: string } | { nom: 'comparer' } | { nom: 'photo'; photo: PhotoProgression };

export function CartePhotosProgression({ jour }: { jour: string }) {
  const { pesees, profil } = useStore();
  const { album, pret, changer } = useAlbum();
  const [vue, setVue] = useState<Vue | null>(null);
  if (!pret) return null;

  const n = album.photos.length;
  const reste = joursAvantProchaine(album, jour);
  const cEstLeMoment = reste === null || reste <= 0;
  const derniere = n ? trierPhotos(album.photos)[n - 1] : null;

  const prendre = async (camera: boolean) => {
    const r = await prendrePhoto(camera, `photo-${Date.now()}`);
    if (!r) return;
    if ('erreur' in r) Alert.alert('Photo', r.erreur);
    else setVue({ nom: 'ajout', uri: r.uri });
  };

  return (
    <>
      <Carte accent={cEstLeMoment && n > 0 ? C.accent : undefined}>
        <Texte type="label">PHOTOS DE PROGRESSION</Texte>
        {n === 0 ? (
          <Texte type="petit">
            La balance ne dit pas tout : une photo par semaine montre ta silhouette changer. Tes photos restent sur ce téléphone, rien que pour toi.
          </Texte>
        ) : (
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            {derniere && <Image source={{ uri: derniere.uri }} style={{ width: 56, height: 74, borderRadius: 8, backgroundColor: C.backgroundSelected }} contentFit="cover" />}
            <View style={{ flex: 1, gap: 2 }}>
              <Texte type="gras">
                {n} photo{n > 1 ? 's' : ''}
              </Texte>
              <Texte type="petit" couleur={cEstLeMoment ? C.accent : undefined}>
                {cEstLeMoment ? 'C’est le jour de ta photo !' : `Prochaine photo dans ${reste} jour${reste! > 1 ? 's' : ''}.`}
              </Texte>
            </View>
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Bouton titre="📸 Prendre" secondaire={!cEstLeMoment} onPress={() => prendre(true)} />
          </View>
          <View style={{ flex: 1 }}>
            <Bouton titre={n >= 2 ? 'Comparer' : 'Voir'} secondaire onPress={() => setVue(n >= 2 ? { nom: 'comparer' } : { nom: 'album' })} />
          </View>
        </View>
      </Carte>

      <EcranPhotos
        vue={vue}
        setVue={setVue}
        album={album}
        changer={changer}
        jour={jour}
        prendre={prendre}
        poidsSecours={profil?.poidsKg ?? null}
        pesees={pesees}
      />
    </>
  );
}

type PropsEcran = {
  vue: Vue | null;
  setVue: (v: Vue | null) => void;
  album: AlbumPhotos;
  changer: (f: (a: AlbumPhotos) => AlbumPhotos) => void;
  jour: string;
  prendre: (camera: boolean) => void;
  poidsSecours: number | null;
  pesees: ReturnType<typeof useStore>['pesees'];
};

function EcranPhotos(props: PropsEcran) {
  const { vue, setVue } = props;
  const insets = useSafeAreaInsets();
  if (!vue) return null;
  const retour = () => (vue.nom === 'album' || vue.nom === 'comparer' ? setVue(null) : setVue({ nom: 'album' }));
  const titres = { album: 'Mes photos', ajout: 'Nouvelle photo', comparer: 'Avant / après', photo: 'Photo' };
  return (
    <Modal visible animationType="slide" onRequestClose={retour}>
      <View style={{ flex: 1, backgroundColor: C.background, paddingTop: insets.top }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
          <Pressable onPress={retour} hitSlop={12} accessibilityLabel="Retour">
            <Texte type="chiffre">‹</Texte>
          </Pressable>
          <Texte type="chiffre" style={{ flex: 1 }}>
            {titres[vue.nom]}
          </Texte>
          {vue.nom === 'comparer' && <Bouton titre="Toutes" secondaire onPress={() => setVue({ nom: 'album' })} />}
          {vue.nom === 'album' && props.album.photos.length >= 2 && <Bouton titre="Comparer" secondaire onPress={() => setVue({ nom: 'comparer' })} />}
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 32 }}>
          {vue.nom === 'album' && <Album {...props} />}
          {vue.nom === 'ajout' && <Ajout {...props} uri={vue.uri} />}
          {vue.nom === 'comparer' && <Comparer {...props} />}
          {vue.nom === 'photo' && <UnePhoto {...props} photo={vue.photo} />}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Confidentialite() {
  return (
    <Texte type="petit">
      🔒 Tes photos restent uniquement sur ce téléphone, dans un dossier privé de l’appli (pas dans ta galerie). Elles ne sont jamais envoyées à l’IA et ne
      sont pas dans le fichier de sauvegarde. Si tu changes de téléphone, garde celles que tu veux avec le bouton « Partager » sur une photo.
    </Texte>
  );
}

function Album({ album, changer, setVue, prendre, pesees }: PropsEcran) {
  const photos = trierPhotos(album.photos).reverse();
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Bouton titre="📸 Prendre une photo" onPress={() => prendre(true)} />
        </View>
        <View style={{ flex: 1 }}>
          <Bouton titre="Depuis la galerie" secondaire onPress={() => prendre(false)} />
        </View>
      </View>
      <Carte>
        <Choix
          libelle="ME RAPPELER DE PRENDRE UNE PHOTO"
          options={CADENCES.map((c) => ({ valeur: String(c.valeur), texte: c.texte }))}
          valeur={String(album.cadence)}
          onChange={(v) => changer((a) => ({ ...a, cadence: Number(v) as Cadence }))}
        />
        <Texte type="petit">Astuce : même endroit, même lumière, même tenue, le matin à jeun. Les photos se comparent bien mieux.</Texte>
      </Carte>
      {photos.length === 0 ? (
        <Texte type="petit">Pas encore de photo. Prends la première aujourd’hui : dans quelques semaines, tu seras content de l’avoir.</Texte>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {photos.map((p) => (
            <Pressable key={p.id} onPress={() => setVue({ nom: 'photo', photo: p })} style={{ width: '31%' }} accessibilityLabel={`Photo du ${dateCourte(p.date)}`}>
              <Image source={{ uri: p.uri }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 10, backgroundColor: C.backgroundSelected }} contentFit="cover" />
              <Texte type="petit">{dateCourte(p.date)}</Texte>
              <Texte type="petit" couleur={C.textSecondary}>
                {nomAngle(p.angle)} · {kg(poidsPhoto(p, pesees))}
              </Texte>
            </Pressable>
          ))}
        </View>
      )}
      <Confidentialite />
    </>
  );
}

function Ajout({ uri, jour, changer, setVue, pesees, poidsSecours, album }: PropsEcran & { uri: string }) {
  const derniereAngle = trierPhotos(album.photos).at(-1)?.angle ?? 'face';
  const [angle, setAngle] = useState<Angle>(derniereAngle);
  const [dateTexte, setDateTexte] = useState(dateCourte(jour));
  const date = lireDate(dateTexte);
  const poids = date ? (poidsALaDate(pesees, date) ?? (date === jour ? poidsSecours : null)) : null;

  const enregistrer = () => {
    if (!date || date > jour) {
      Alert.alert('Date', 'Indique une date passée, par exemple 21/12/2026.');
      return;
    }
    const photo: PhotoProgression = { id: `${Date.now()}`, date, angle, uri, poidsKg: poids };
    changer((a) => ({ ...a, photos: [...a.photos, photo] }));
    setVue({ nom: 'album' });
  };
  const annuler = () => {
    supprimerFichierPhoto(uri);
    setVue({ nom: 'album' });
  };

  return (
    <>
      <Image source={{ uri }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 14, backgroundColor: C.backgroundSelected }} contentFit="contain" />
      <Choix libelle="CÔTÉ" options={ANGLES} valeur={angle} onChange={setAngle} />
      <Champ libelle="DATE DE LA PHOTO" value={dateTexte} onChangeText={setDateTexte} placeholder="21/12/2026" keyboardType="numbers-and-punctuation" />
      <Texte type="petit">Poids ce jour-là : {kg(poids)} (d’après tes pesées).</Texte>
      <Bouton titre="Garder cette photo" onPress={enregistrer} />
      <Bouton titre="Annuler" secondaire onPress={annuler} />
    </>
  );
}

function Comparer({ album, pesees, setVue }: PropsEcran) {
  const [angle, setAngle] = useState<Angle>(angleParDefaut(album.photos));
  const defaut = paireParDefaut(album.photos, angle);
  const [choix, setChoix] = useState<{ angle: Angle; avant: string; apres: string } | null>(null);
  const [cote, setCote] = useState<'avant' | 'apres'>('apres');
  const [rideau, setRideau] = useState(false);
  const { tourTaille } = useStore();
  const liste = trierPhotos(album.photos.filter((p) => p.angle === angle));
  const trouver = (id?: string) => liste.find((p) => p.id === id);
  const avant = (choix?.angle === angle && trouver(choix.avant)) || defaut?.[0];
  const apres = (choix?.angle === angle && trouver(choix.apres)) || defaut?.[1];
  const anglesDispo = ANGLES.filter((a) => album.photos.some((p) => p.angle === a.valeur));

  const tailleAvant = avant ? mesureProche(tourTaille ?? [], avant.date) : null;
  const tailleApres = apres ? mesureProche(tourTaille ?? [], apres.date) : null;

  const choisir = (p: PhotoProgression) => {
    if (!avant || !apres) return;
    const suivant = cote === 'avant' ? { avant: p.id, apres: apres.id } : { avant: avant.id, apres: p.id };
    setChoix({ angle, ...suivant });
  };

  return (
    <>
      {anglesDispo.length > 1 && <Choix options={anglesDispo} valeur={angle} onChange={setAngle} />}
      {!avant || !apres ? (
        <Carte>
          <Texte type="gras">Il faut 2 photos du même côté</Texte>
          <Texte type="petit">Prends une autre photo « {nomAngle(angle)} » dans quelques jours pour voir la différence.</Texte>
          <Bouton titre="Voir mes photos" secondaire onPress={() => setVue({ nom: 'album' })} />
        </Carte>
      ) : (
        <>
          <Segments
            valeur={rideau ? 'rideau' : 'cote'}
            onChange={(v) => setRideau(v === 'rideau')}
            options={[
              { valeur: 'cote', texte: 'Côte à côte' },
              { valeur: 'rideau', texte: 'Glisser' },
            ]}
          />
          {rideau && <Rideau avant={avant} apres={apres} />}
          <View style={{ flexDirection: 'row', gap: 8, display: rideau ? 'none' : 'flex' }}>
            {([
              ['avant', 'AVANT', avant],
              ['apres', 'APRÈS', apres],
            ] as const).map(([cle, titre, p]) => (
              <Pressable key={cle} onPress={() => setCote(cle)} style={{ flex: 1, gap: 4 }} accessibilityLabel={`Changer la photo ${titre.toLowerCase()}`}>
                <Image
                  source={{ uri: p.uri }}
                  style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 12, borderWidth: 2, borderColor: cote === cle ? C.accent : 'transparent', backgroundColor: C.backgroundSelected }}
                  contentFit="cover"
                />
                <Texte type="label" couleur={cle === 'apres' ? C.accent : undefined}>
                  {titre}
                </Texte>
                <Texte type="gras">{kg(poidsPhoto(p, pesees))}</Texte>
                <Texte type="petit">{dateCourte(p.date)}</Texte>
              </Pressable>
            ))}
          </View>
          <Carte accent={C.accent}>
            <Texte>{resumeComparaison(avant, apres, pesees)}</Texte>
            {tailleAvant !== null && tailleApres !== null && (
              <Texte type="petit">
                📏 Tour de taille : {virgule(tailleAvant)} → {virgule(tailleApres)} cm ({signe(tailleApres - tailleAvant)} cm)
              </Texte>
            )}
          </Carte>
          {liste.length > 2 && !rideau && (
            <>
              <Texte type="petit">Touche une photo ci-dessous pour changer la photo {cote === 'avant' ? '« avant »' : '« après »'} (cadre vert).</Texte>
              <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
                {liste.map((p) => {
                  const actif = p.id === (cote === 'avant' ? avant.id : apres.id);
                  return (
                    <Pressable key={p.id} onPress={() => choisir(p)} accessibilityLabel={`Photo du ${dateCourte(p.date)}`}>
                      <Image
                        source={{ uri: p.uri }}
                        style={{ width: 64, height: 86, borderRadius: 8, borderWidth: 2, borderColor: actif ? C.accent : 'transparent', backgroundColor: C.backgroundSelected }}
                        contentFit="cover"
                      />
                      <Texte type="petit">{dateCourte(p.date).slice(0, 5)}</Texte>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )}
        </>
      )}
      <Confidentialite />
    </>
  );
}

/** Les deux photos l'une sur l'autre : le doigt déplace la limite entre avant et après. */
function Rideau({ avant, apres }: { avant: PhotoProgression; apres: PhotoProgression }) {
  const [largeur, setLargeur] = useState(0);
  const [part, setPart] = useState(0.5);
  const bouger = (x: number) => largeur > 0 && setPart(Math.min(1, Math.max(0, x / largeur)));
  const hauteur = (largeur * 4) / 3;
  const etiquette = { position: 'absolute' as const, top: 10, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 };
  return (
    <View
      testID="rideau"
      accessibilityLabel="Glisse le doigt pour passer de la photo avant à la photo après"
      onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => bouger(e.nativeEvent.locationX)}
      onResponderMove={(e) => bouger(e.nativeEvent.locationX)}
      style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 14, overflow: 'hidden', backgroundColor: C.backgroundSelected }}>
      {/* Rien ici ne reçoit le doigt : la position reste mesurée depuis le bord de la photo. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}>
        <Image source={{ uri: apres.uri }} style={{ width: largeur, height: hauteur }} contentFit="cover" />
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: part * largeur, overflow: 'hidden' }}>
          <Image source={{ uri: avant.uri }} style={{ width: largeur, height: hauteur }} contentFit="cover" />
        </View>
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: part * largeur - 1.5, width: 3, backgroundColor: C.accent }} />
        <View style={[etiquette, { left: 10 }]}>
          <Texte type="petit" couleur="#FFFFFF">
            Avant · {dateCourte(avant.date)}
          </Texte>
        </View>
        <View style={[etiquette, { right: 10 }]}>
          <Texte type="petit" couleur="#FFFFFF">
            Après · {dateCourte(apres.date)}
          </Texte>
        </View>
      </View>
    </View>
  );
}

function UnePhoto({ photo, pesees, changer, setVue }: PropsEcran & { photo: PhotoProgression }) {
  const supprimer = () =>
    Alert.alert('Supprimer cette photo ?', `Photo du ${dateCourte(photo.date)}. Elle sera effacée du téléphone.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          supprimerFichierPhoto(photo.uri);
          changer((a) => ({ ...a, photos: a.photos.filter((p) => p.id !== photo.id) }));
          setVue({ nom: 'album' });
        },
      },
    ]);
  const partager = async () => {
    if (!(await partagerPhoto(photo.uri))) Alert.alert('Partager', 'Ce téléphone ne sait pas partager de fichier.');
  };
  return (
    <>
      <Image source={{ uri: photo.uri }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 14, backgroundColor: C.backgroundSelected }} contentFit="contain" />
      <Texte type="gras">
        {dateCourte(photo.date)} · {nomAngle(photo.angle)} · {kg(poidsPhoto(photo, pesees))}
      </Texte>
      <Bouton titre="Partager (pour la garder ailleurs)" secondaire onPress={partager} />
      <Bouton titre="Supprimer" couleur={C.orange} onPress={supprimer} />
    </>
  );
}
