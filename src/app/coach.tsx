import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Keyboard, Modal, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance, type ViewInstance } from 'react-native';

import { AjouterPlat } from '@/components/ajouter-plat';
import { CopierPartager, PlatDuCoach } from '@/components/coach-actions';
import { ModeRestaurant } from '@/components/mode-restaurant';
import { PlanningSemaine } from '@/components/planning-semaine';
import { C, Ecran, Texte } from '@/components/ui';
import { BottomTabInset } from '@/constants/theme';
import { platsDuTexte, suggestionsDuMoment } from '@/lib/coach-plats';
import { demanderCoach, ErreurAnalyse, quandCaRemarche, type MessageCoach, type ModeCoach } from '@/lib/ia';
import { sportPourCoach } from '@/lib/coach-sport';
import { objectifMacros } from '@/lib/nutrition';
import { choisirImage } from '@/lib/photo';
import { aujourdhui, cleSeance, semaineEnCours, useStore } from '@/lib/store';
import { bilanSemaine, decalerJour, vitesseHebdo } from '@/lib/suivi';
import { genererProgramme } from '@/lib/training';

const CLE = 'appli-minceur/coach-v1';
const CLE_LIMITE = 'appli-minceur/coach-limite-v1';
const MAX_MESSAGES = 40;

type Message = MessageCoach & { id: string; imageUri?: string; erreur?: boolean; mode?: ModeCoach; ajouts?: Record<number, string> };
// `ajouts` : numéro du plat proposé → identifiant du repas ajouté au journal.
type Limite = { jusqua: number; parJour: boolean };

/** Plats d'une réponse (lus dans le texte pour les messages d'avant cette fonction). */
const platsDe = (m: Message) => (m.role === 'coach' && !m.erreur ? m.plats ?? platsDuTexte(m.texte) : []);

export default function CoachScreen() {
  const { profil, repas, pesees, ajouterRepas, supprimerRepas, seancesFaites, semaineSport, journalSport, historiqueCharges, charges, remplacements, genes } = useStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [charge, setCharge] = useState(false);
  // Plat du coach en train d'être ajouté au journal.
  const [aAjouter, setAAjouter] = useState<{ message: string; numero: number } | null>(null);
  const [texte, setTexte] = useState('');
  const [image, setImage] = useState<{ uri: string; base64: string } | null>(null);
  const [attente, setAttente] = useState(false);
  // Texte du coach qui s'écrit pendant que Gemini répond (affiché au fil de l'eau).
  const [enCours, setEnCours] = useState('');
  // Limite gratuite atteinte : bandeau avec l'heure où l'IA remarche.
  const [limite, setLimite] = useState<Limite | null>(null);
  const [grande, setGrande] = useState<string | null>(null);
  const [resto, setResto] = useState(false);
  const [planning, setPlanning] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  // On ne suit la réponse vers le bas que si la personne n'est pas remontée lire plus haut.
  const enBas = useRef(true);
  const hauteur = useRef(0);
  const racine = useRef<ViewInstance>(null);
  // Hauteur du clavier qui recouvre l'écran (Android affiche l'appli sous le clavier).
  const [clavier, setClavier] = useState<{ ouvert: boolean; recouvre: number }>({ ouvert: false, recouvre: 0 });

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const montre = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      const hautClavier = e.endCoordinates.screenY;
      const repli = () => setClavier({ ouvert: true, recouvre: Math.max(0, e.endCoordinates.height - BottomTabInset) });
      if (!racine.current) return repli();
      racine.current.measureInWindow((_x, y, _l, h) => {
        if (!h) return repli();
        setClavier({ ouvert: true, recouvre: Math.max(0, y + h - hautClavier) });
        setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
      });
    });
    const cache = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setClavier({ ouvert: false, recouvre: 0 }),
    );
    return () => {
      montre.remove();
      cache.remove();
    };
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(CLE_LIMITE)
      .then((b) => {
        const l: Limite | null = b ? JSON.parse(b) : null;
        if (l && l.jusqua > Date.now()) setLimite(l);
      })
      .catch(() => {});
  }, []);

  // Le bandeau disparaît tout seul quand l'heure est passée.
  useEffect(() => {
    if (!limite) return;
    const t = setInterval(() => {
      if (limite.jusqua <= Date.now()) {
        setLimite(null);
        AsyncStorage.removeItem(CLE_LIMITE).catch(() => {});
      }
    }, 15000);
    return () => clearInterval(t);
  }, [limite]);

  const noterLimite = (l?: Limite) => {
    if (l) {
      setLimite(l);
      AsyncStorage.setItem(CLE_LIMITE, JSON.stringify(l)).catch(() => {});
    } else if (limite) {
      setLimite(null);
      AsyncStorage.removeItem(CLE_LIMITE).catch(() => {});
    }
  };

  useEffect(() => {
    AsyncStorage.getItem(CLE)
      .then((b) => b && setMessages(JSON.parse(b)))
      .catch(() => {})
      .finally(() => setCharge(true));
  }, []);

  // Sauvegarde hors attente : une question restée sans réponse n'est pas gardée.
  useEffect(() => {
    if (!charge || attente) return;
    // On ne garde pas les photos en mémoire (trop lourdes), seulement le texte.
    const leger = messages.filter((m) => !m.erreur).slice(-MAX_MESSAGES).map(({ imageBase64: _b, ...m }) => m);
    AsyncStorage.setItem(CLE, JSON.stringify(leger)).catch(() => {});
  }, [messages, charge, attente]);

  const obj = profil ? objectifMacros(profil) : null;
  const duJour = repas.filter((r) => r.date === aujourdhui());
  const reste = Math.round((obj?.kcal ?? 2000) - duJour.reduce((s, r) => s + r.kcal, 0));

  const sport = () => {
    if (!profil) return undefined;
    const programme = genererProgramme({ niveau: profil.niveauSport, lieu: profil.lieuSport, joursParSemaine: profil.joursSport, remplacements, genes });
    const n = semaineEnCours({ profil, seancesFaites, semaineSport }, programme);
    return sportPourCoach({
      niveau: profil.niveauSport,
      lieu: profil.lieuSport,
      semaine: programme[n - 1],
      estFaite: (i) => seancesFaites.includes(cleSeance(profil.debutProgramme, n, i)),
      journal: journalSport,
      historique: historiqueCharges,
      charges,
      genes,
      jour: aujourdhui(),
    });
  };

  const contexte = () => {
    const auj = aujourdhui();
    const semaine = bilanSemaine(pesees, repas, decalerJour(auj, -1), obj?.kcal ?? 2000, () => obj?.kcal ?? 2000);
    return {
      objectifKcal: obj?.kcal ?? 2000,
      proteinesG: obj?.proteinesG ?? 120,
      glucidesG: obj?.glucidesG,
      lipidesG: obj?.lipidesG,
      glucidesManges: duJour.reduce((s, r) => s + r.glucidesG, 0),
      lipidesManges: duJour.reduce((s, r) => s + r.lipidesG, 0),
      semaine: semaine.moyenneKcal === null ? undefined : { moyenneKcal: semaine.moyenneKcal, joursNotes: semaine.joursNotes },
      kgParSemaine: vitesseHebdo(pesees, auj) ?? undefined,
      kcalMangees: duJour.reduce((s, r) => s + r.kcal, 0),
      proteinesMangees: duJour.reduce((s, r) => s + r.proteinesG, 0),
      repasDuJour: duJour.map((r) => `${r.nom} (${r.kcal} kcal)`),
      poidsKg: profil?.poidsKg ?? 0,
      poidsCibleKg: profil?.poidsCibleKg ?? 0,
      prenom: profil?.prenom,
      regime: profil?.regime,
      sport: sport(),
      heure: `${new Date().getHours()} h ${String(new Date().getMinutes()).padStart(2, '0')}`,
    };
  };

  const envoyer = async (contenu?: string) => {
    const t = (contenu ?? texte).trim();
    if ((!t && !image) || attente) return;
    const nouveau: Message = {
      id: `${Date.now()}`,
      role: 'utilisateur',
      texte: t || (image ? 'Voici ce que j’ai. Que me conseilles-tu ?' : ''),
      imageBase64: image?.base64,
      imageUri: image?.uri,
    };
    const liste = [...messages.filter((m) => !m.erreur), nouveau];
    enBas.current = true;
    setMessages(liste);
    // Une question rapide n'efface pas ce qui était en train d'être écrit.
    if (contenu === undefined) setTexte('');
    setImage(null);
    setAttente(true);
    try {
      const r = await demanderCoach(liste, contexte(), setEnCours);
      const reponse: Message = { id: `${Date.now()}-c`, role: 'coach', texte: r.texte, plats: r.plats, suites: r.suites, mode: r.mode === 'normal' ? undefined : r.mode };
      setMessages((l) => [...l, reponse]);
      noterLimite(r.limite);
    } catch (e) {
      const msg = e instanceof ErreurAnalyse ? e.message : 'Erreur inattendue.';
      // On retire le message qui n'a pas eu de réponse et on le remet dans la zone de texte.
      if (contenu === undefined) setTexte(t);
      if (nouveau.imageBase64 && nouveau.imageUri) setImage({ uri: nouveau.imageUri, base64: nouveau.imageBase64 });
      const aide = /clé/i.test(msg) ? '' : contenu ? '\n\nTouche à nouveau la suggestion pour réessayer.' : '\n\nTon message est remis en bas : touche ➤ pour réessayer.';
      setMessages((l) => [...l.filter((m) => m.id !== nouveau.id), { id: `${Date.now()}-e`, role: 'coach', texte: msg + aide, erreur: true }]);
    } finally {
      setAttente(false);
      setEnCours('');
    }
  };

  const ajouterPhoto = async (camera: boolean) => {
    const r = await choisirImage(camera);
    if (r && 'erreur' in r) Alert.alert('Photo', r.erreur);
    else if (r) setImage(r);
  };

  const menuPhoto = () =>
    Alert.alert('Ajouter une photo', 'Par exemple ton frigo, un plat ou une étiquette.', [
      { text: 'Prendre une photo', onPress: () => ajouterPhoto(true) },
      { text: 'Choisir dans la galerie', onPress: () => ajouterPhoto(false) },
      { text: 'Annuler', style: 'cancel' },
    ]);

  const effacer = () =>
    Alert.alert('Nouvelle conversation', 'Effacer toute la conversation avec le coach ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Effacer',
        style: 'destructive',
        onPress: () => setMessages([]),
      },
    ]);

  const noterAjout = (message: string, numero: number, idRepas: string) =>
    setMessages((l) => l.map((m) => (m.id === message ? { ...m, ajouts: { ...m.ajouts, [numero]: idRepas } } : m)));
  const messageOuvert = aAjouter && messages.find((m) => m.id === aAjouter.message);
  const platOuvert = messageOuvert ? platsDe(messageOuvert)[aAjouter.numero] : null;
  const dernier = messages[messages.length - 1];

  const [imagesCassees, setImagesCassees] = useState<Set<string>>(new Set());

  return (
    <Ecran
      titre="Coach"
      sousTitre={!obj ? 'Ton coach IA' : reste >= 0 ? `Il te reste ${reste} kcal` : `${-reste} kcal au-dessus`}
      defilement={false}
      droite={
        messages.length > 0 && !attente ? (
          <Pressable accessibilityRole="button" onPress={effacer} hitSlop={10} style={{ paddingVertical: 8 }}>
            <Texte type="petit">Nouvelle conversation</Texte>
          </Pressable>
        ) : null
      }>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Outil icone="📅" titre="Menus de la semaine" couleur={C.accent} onPress={() => setPlanning(true)} />
        <Outil icone="🍽️" titre="Mode restaurant" couleur={C.orange} onPress={() => setResto(true)} />
      </View>
      <PlanningSemaine visible={planning} onFermer={() => setPlanning(false)} />
      <View ref={racine} style={{ flex: 1 }}>
        {limite && (
          <View style={{ backgroundColor: C.backgroundElement, borderColor: C.orange, borderWidth: 1, borderRadius: 14, padding: 10, marginBottom: 10, gap: 2 }}>
            <Texte type="gras" couleur={C.orange}>
              {limite.parJour ? '⏳ Limite gratuite du jour atteinte' : '⏳ Trop de questions d’un coup'}
            </Texte>
            <Texte type="petit">
              L’IA complète remarche {quandCaRemarche(limite.jusqua)}. En attendant : mode secours.
            </Texte>
          </View>
        )}
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{ gap: 10, paddingBottom: 12 }}
          onContentSizeChange={() => enBas.current && scroll.current?.scrollToEnd({ animated: true })}
          onScroll={({ nativeEvent: e }) => {
            const y = e.contentOffset.y;
            // Remonter = arrêter de suivre. Le défilement automatique, lui, ne va que vers le bas.
            if (y + e.layoutMeasurement.height >= e.contentSize.height - 40) enBas.current = true;
            else if (y < hauteur.current) enBas.current = false;
            hauteur.current = y;
          }}
          scrollEventThrottle={64}
          keyboardShouldPersistTaps="handled">
          {messages.length === 0 && (
            <View style={{ gap: 10 }}>
              <Texte type="petit">
                Demande-moi une idée de repas, envoie une photo de ton frigo, ou décris ce que tu as mangé : tu pourras ajouter les kcal à ton journal en un geste. Je connais aussi ton programme de sport et tes dernières séances.
              </Texte>
              {suggestionsDuMoment(new Date().getHours(), reste).map((s) => (
                <Pressable key={s} onPress={() => envoyer(s)} style={{ backgroundColor: C.backgroundElement, borderColor: C.bordure, borderWidth: 1, borderRadius: 14, padding: 12 }}>
                  <Texte>{s}</Texte>
                </Pressable>
              ))}
            </View>
          )}
          {messages.map((m) => {
            const moi = m.role === 'utilisateur';
            const plats = platsDe(m);
            const versProfil = m.erreur && /clé/i.test(m.texte);
            return (
              <View key={m.id} style={{ alignSelf: moi ? 'flex-end' : 'flex-start', maxWidth: '86%', gap: 6, alignItems: moi ? 'flex-end' : 'flex-start' }}>
                {m.imageUri && !imagesCassees.has(m.imageUri) ? (
                  <Pressable onPress={() => setGrande(m.imageUri!)}>
                    <Image
                      source={{ uri: m.imageUri }}
                      onError={() => setImagesCassees((s) => new Set(s).add(m.imageUri!))}
                      style={{ width: 220, height: 165, borderRadius: 16, backgroundColor: C.backgroundElement }} />
                  </Pressable>
                ) : null}
              <View
                style={{
                  backgroundColor: moi ? C.accent : C.backgroundElement,
                  borderColor: m.erreur ? C.danger : C.bordure,
                  borderWidth: moi ? 0 : 1,
                  borderRadius: 18,
                  borderBottomRightRadius: moi ? 4 : 18,
                  borderBottomLeftRadius: moi ? 18 : 4,
                  padding: 12,
                  gap: 8,
                }}>
                <Texte selectionnable couleur={moi ? C.accentText : m.erreur ? C.danger : C.text}>{m.texte}</Texte>
                {m.mode && (
                  <Texte type="petit" couleur={C.orange}>
                    {m.mode === 'secours' ? '⚡ Mode secours : IA plus légère' : '📴 Mode secours : réponse sans IA'}
                  </Texte>
                )}
                {versProfil && (
                  <Pressable onPress={() => router.navigate({ pathname: '/profil', params: { haut: 'cle' } })} style={{ alignSelf: 'flex-start', backgroundColor: C.accent, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }}>
                    <Texte type="gras" couleur={C.accentText}>
                      Aller au Profil pour ajouter la clé
                    </Texte>
                  </Pressable>
                )}
              </View>
                {plats.map((p, i) => {
                  const ajoute = repas.find((x) => x.id === m.ajouts?.[i]);
                  return (
                    <PlatDuCoach
                      key={i}
                      plat={p}
                      ajoute={ajoute}
                      onAjouter={() => {
                        Keyboard.dismiss();
                        setAAjouter({ message: m.id, numero: i });
                      }}
                      onAnnuler={() => ajoute && supprimerRepas(ajoute.id)}
                    />
                  );
                })}
                {!moi && !m.erreur && <CopierPartager texte={m.texte} />}
              </View>
            );
          })}
          {!attente && !!dernier?.suites?.length && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {dernier.suites.map((s) => (
                <Pressable
                  key={s}
                  accessibilityRole="button"
                  onPress={() => envoyer(s)}
                  style={({ pressed }) => ({ borderColor: C.accent, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, opacity: pressed ? 0.6 : 1 })}>
                  <Texte type="petit" couleur={C.accent}>
                    {s}
                  </Texte>
                </Pressable>
              ))}
            </View>
          )}
          {attente && enCours !== '' && (
            <View style={{ alignSelf: 'flex-start', maxWidth: '86%', backgroundColor: C.backgroundElement, borderColor: C.bordure, borderWidth: 1, borderRadius: 18, borderBottomLeftRadius: 4, padding: 12 }}>
              <Texte>{enCours}▍</Texte>
            </View>
          )}
          {attente && enCours === '' && (
            <View style={{ alignSelf: 'flex-start', flexDirection: 'row', gap: 8, alignItems: 'center', padding: 8 }}>
              <ActivityIndicator color={C.accent} />
              <Texte type="petit">Le coach réfléchit…</Texte>
            </View>
          )}
        </ScrollView>

        {image && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, marginBottom: 8, backgroundColor: C.backgroundElement, borderColor: C.bordure, borderWidth: 1, borderRadius: 16 }}>
            <Pressable onPress={() => setGrande(image.uri)}>
              <Image source={{ uri: image.uri }} style={{ width: 64, height: 64, borderRadius: 12 }} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Texte type="gras">Photo jointe</Texte>
              <Texte type="petit">Touche-la pour la voir en grand</Texte>
            </View>
            <Pressable onPress={() => setImage(null)} hitSlop={8} style={rond(C.backgroundSelected)}>
              <Texte type="gras" couleur={C.danger}>
                ✕
              </Texte>
            </Pressable>
          </View>
        )}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: 8,
            paddingTop: 4,
            paddingBottom: clavier.ouvert ? clavier.recouvre + 8 : BottomTabInset + 8,
          }}>
          <Pressable onPress={menuPhoto} style={rond(C.backgroundSelected)}>
            <Texte type="gras">📷</Texte>
          </Pressable>
          <TextInput
            value={texte}
            onChangeText={setTexte}
            placeholder="Écris au coach…"
            placeholderTextColor={C.textSecondary}
            multiline
            style={{
              flex: 1,
              maxHeight: 120,
              color: C.text,
              backgroundColor: C.backgroundElement,
              borderColor: C.bordure,
              borderWidth: 1,
              borderRadius: 22,
              paddingHorizontal: 16,
              paddingVertical: 11,
              fontSize: 16,
            }}
          />
          <Pressable onPress={() => envoyer()} style={rond(texte.trim() || image ? C.accent : C.backgroundSelected)}>
            <Texte type="gras" couleur={texte.trim() || image ? C.accentText : C.textSecondary}>
              ➤
            </Texte>
          </Pressable>
        </View>
      </View>

      <Modal visible={!!grande} transparent animationType="fade" onRequestClose={() => setGrande(null)}>
        <Pressable onPress={() => setGrande(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center' }}>
          {grande && <Image source={{ uri: grande }} style={{ width: '100%', height: '80%' }} resizeMode="contain" />}
          <View style={{ position: 'absolute', top: 48, right: 20, ...rond(C.backgroundSelected) }}>
            <Texte type="gras">✕</Texte>
          </View>
          <View style={{ position: 'absolute', bottom: 48, alignSelf: 'center' }}>
            <Texte type="petit">Touche l’écran pour fermer</Texte>
          </View>
        </Pressable>
      </Modal>
      <AjouterPlat
        plat={platOuvert}
        reste={reste}
        onFermer={() => setAAjouter(null)}
        onAjouter={(r) => {
          if (aAjouter) noterAjout(aAjouter.message, aAjouter.numero, ajouterRepas(r));
          setAAjouter(null);
        }}
      />
      <ModeRestaurant visible={resto} onFermer={() => setResto(false)} />
    </Ecran>
  );
}

const rond = (fond: string) => ({ width: 46, height: 46, borderRadius: 23, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: fond });

/** Bouton compact en haut du coach (menus, restaurant). */
function Outil({ icone, titre, couleur, onPress }: { icone: string; titre: string; couleur: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.backgroundElement, borderColor: couleur, borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
      <Texte>{icone}</Texte>
      <Texte type="gras" style={{ flex: 1, fontSize: 13 }}>
        {titre}
      </Texte>
    </Pressable>
  );
}
