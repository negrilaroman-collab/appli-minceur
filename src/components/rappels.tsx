// Rappels : carte de réglage du Profil, et mise à jour des rappels programmés.
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, Pressable, Switch, View } from 'react-native';

import { C, Carte, Texte } from '@/components/ui';
import { demanderAutorisation, essayerRappel, programmerRappels, RAPPELS_POSSIBLES, rappelsAutorises, suivreRappelsTouches } from '@/lib/notifications';
import { CLES_RAPPELS, decalerHeure, INFOS_RAPPELS, libelleHeure, prochainsRappels, rappelsParDefaut, type CleRappel, type Rappel } from '@/lib/rappels';
import { aujourdhui, cleSeance, semaineEnCours, useStore } from '@/lib/store';
import { genererProgramme } from '@/lib/training';

// Lundi en premier, comme sur un calendrier français.
const JOURS = [1, 2, 3, 4, 5, 6, 0];
const LETTRES = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const NOMS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

/** Garde les rappels du téléphone à jour. N'affiche rien ; placé une seule fois, à la racine. */
export function SynchroRappels() {
  const { pret, profil, repas, pesees, seancesFaites, semaineSport, journalSport, remplacements, rappels } = useStore();
  // Un nouveau passage à chaque retour dans l'appli : le jour a pu changer.
  const [passage, setPassage] = useState(0);

  useEffect(() => {
    const abo = AppState.addEventListener('change', (e) => e === 'active' && setPassage((n) => n + 1));
    return () => abo.remove();
  }, []);

  useEffect(() => suivreRappelsTouches((page) => router.navigate(page as Href)), []);

  useEffect(() => {
    if (!pret || !RAPPELS_POSSIBLES) return;
    // Petite attente : plusieurs changements d'affilée ne programment qu'une fois.
    const t = setTimeout(() => {
      const jour = aujourdhui();
      const faits: CleRappel[] = [];
      if (repas.some((r) => r.date === jour && r.moment === 'dejeuner')) faits.push('dejeuner');
      if (repas.some((r) => r.date === jour && r.moment === 'diner')) faits.push('diner');
      if (journalSport?.some((s) => s.date === jour && s.type !== 'souplesse')) faits.push('sport');
      if (pesees.some((p) => p.date === jour)) faits.push('pesee');
      let seance: string | undefined;
      if (profil && rappels?.sport.actif) {
        const programme = genererProgramme({ niveau: profil.niveauSport, lieu: profil.lieuSport, joursParSemaine: profil.joursSport, remplacements });
        const n = semaineEnCours({ profil, seancesFaites, semaineSport }, programme);
        seance = programme[n - 1].seances.find((_, i) => !seancesFaites.includes(cleSeance(profil.debutProgramme, n, i)))?.titre;
      }
      programmerRappels(profil ? prochainsRappels(rappels, { faits, seance }, new Date()) : []);
    }, 1500);
    return () => clearTimeout(t);
  }, [pret, passage, profil, repas, pesees, seancesFaites, semaineSport, journalSport, remplacements, rappels]);

  return null;
}

export function CarteRappels() {
  const { profil, rappels, definirRappel } = useStore();
  const [bloque, setBloque] = useState(false);
  const [essai, setEssai] = useState(false);
  const reglages = rappels ?? rappelsParDefaut(profil?.joursSport);
  const unActif = CLES_RAPPELS.some((c) => reglages[c].actif);

  // Autorisation retirée dans les réglages du téléphone : on le dit au lieu de rester muet.
  useEffect(() => {
    if (!unActif || !RAPPELS_POSSIBLES) return;
    const verifier = () => rappelsAutorises().then((ok) => setBloque(!ok), () => {});
    verifier();
    const abo = AppState.addEventListener('change', (e) => e === 'active' && verifier());
    return () => abo.remove();
  }, [unActif]);

  if (!RAPPELS_POSSIBLES) {
    return (
      <Carte>
        <Texte type="label">RAPPELS</Texte>
        <Texte type="petit">
          Sur iPhone, cette version ne peut pas envoyer de rappels à heure fixe. Astuce : crée-les dans l’appli Rappels d’Apple, par exemple « Noter mon dîner » tous les jours à 20 h 30.
        </Texte>
      </Carte>
    );
  }

  const changer = (cle: CleRappel, r: Partial<Rappel>) => definirRappel(cle, { ...reglages[cle], ...r });
  const activer = async (cle: CleRappel, actif: boolean) => {
    if (actif && !(await demanderAutorisation().catch(() => false))) {
      setBloque(true);
      return;
    }
    setBloque(false);
    changer(cle, { actif });
  };

  return (
    <Carte accent={bloque ? C.orange : undefined}>
      <Texte type="label">RAPPELS</Texte>
      <Texte type="petit">Une notification à l’heure que tu choisis. Rien n’est envoyé si c’est déjà fait.</Texte>
      {CLES_RAPPELS.map((cle) => {
        const r = reglages[cle];
        const { icone, nom } = INFOS_RAPPELS[cle];
        return (
          <View key={cle} style={{ borderTopWidth: 1, borderTopColor: C.bordure, paddingTop: 10, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Texte>{icone}</Texte>
              <View style={{ flex: 1 }}>
                <Texte type="gras">{nom}</Texte>
              </View>
              <Switch
                accessibilityLabel={`Rappel : ${nom}`}
                value={r.actif}
                onValueChange={(v) => activer(cle, v)}
                trackColor={{ true: C.accent, false: C.backgroundSelected }}
                thumbColor={C.text}
              />
            </View>
            {r.actif && (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Fleche texte="−" nom={`Plus tôt : ${nom}`} onPress={() => changer(cle, { heure: decalerHeure(r.heure, -15) })} />
                  <Texte type="chiffre" style={{ minWidth: 90, textAlign: 'center' }}>
                    {libelleHeure(r.heure)}
                  </Texte>
                  <Fleche texte="+" nom={`Plus tard : ${nom}`} onPress={() => changer(cle, { heure: decalerHeure(r.heure, 15) })} />
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {JOURS.map((j) => {
                    const choisi = r.jours.includes(j);
                    return (
                      <Pressable
                        key={j}
                        accessibilityRole="button"
                        accessibilityState={{ selected: choisi }}
                        accessibilityLabel={`${nom} : ${NOMS[j]}`}
                        // Au moins un jour : pour tout arrêter, il y a l'interrupteur.
                        onPress={() => (choisi && r.jours.length === 1 ? undefined : changer(cle, { jours: choisi ? r.jours.filter((x) => x !== j) : [...r.jours, j] }))}
                        style={{ flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: choisi ? C.accent : C.backgroundSelected }}>
                        <Texte type="gras" couleur={choisi ? C.accentText : C.textSecondary}>
                          {LETTRES[j]}
                        </Texte>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        );
      })}
      {bloque && (
        <Pressable accessibilityRole="button" onPress={() => Linking.openSettings()} style={{ paddingVertical: 8 }}>
          <Texte type="gras" couleur={C.orange}>
            Les notifications sont bloquées. Touche ici, puis autorise les notifications. ›
          </Texte>
        </Pressable>
      )}
      {unActif && !bloque && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setEssai(true);
            essayerRappel().catch(() => setBloque(true));
          }}
          style={{ paddingVertical: 8 }}>
          <Texte type="gras" couleur={C.cyan}>
            {essai ? 'Rappel d’essai envoyé, il arrive dans 3 secondes' : 'Envoyer un rappel d’essai'}
          </Texte>
        </Pressable>
      )}
    </Carte>
  );
}

function Fleche({ texte, nom, onPress }: { texte: string; nom: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nom}
      onPress={onPress}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.backgroundSelected, opacity: pressed ? 0.6 : 1 })}>
      <Texte type="chiffre">{texte}</Texte>
    </Pressable>
  );
}
