import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { Assiette } from '@/components/assiette';
import { BandeauAnnuler, type ActionAnnulable } from '@/components/bandeau-annuler';
import { CarteBoissons } from '@/components/boissons';
import { BudgetRepas } from '@/components/budget-repas';
import { EstimationRepas } from '@/components/estimation-repas';
import { LigneGrosRepas } from '@/components/gros-repas';
import { ModeRestaurant } from '@/components/mode-restaurant';
import { ModifierRepas } from '@/components/modifier-repas';
import { PortionRepas } from '@/components/portion-repas';
import { SaisieManuelle } from '@/components/saisie-manuelle';
import { RecettesMaison } from '@/components/recettes-maison';
import { ScannerProduit } from '@/components/scanner-produit';
import { C, Carte, Choix, Ecran, Segments, Texte } from '@/components/ui';
import type { Ingredient } from '@/lib/aliments';
import { finSemaineAffichee } from '@/lib/budget-repas';
import { disponible } from '@/lib/essai';
import { copierRepas, estFavori, repasRecents, type RepasFavori } from '@/lib/repas-rapides';
import { libelleMoment, MOMENTS, momentParDefaut, repasHabituels } from '@/lib/moments';
import { objectifMacros } from '@/lib/nutrition';
import { objectifDuJour } from '@/lib/progres';
import { lirePartage, type PartageRecu } from '@/lib/partage-recu';
import { useStore, type Repas } from '@/lib/store';
import { decalerJour, kcalParJour } from '@/lib/suivi';
import { toucher } from '@/lib/toucher';

const MODES = [
  { valeur: 'photo', texte: 'Photo' },
  { valeur: 'scan', texte: 'Scanner' },
  { valeur: 'aliments', texte: 'Aliments' },
  { valeur: 'texte', texte: 'Décrire' },
  { valeur: 'manuel', texte: 'Manuel' },
] as const;
type Mode = (typeof MODES)[number]['valeur'];

export default function RepasScreen() {
  const { jour: auj, heure, bilans, profil, repas, favoris = [], basculerFavori, ajouterRepas, supprimerRepas, remettreRepas, modifierRepas } = useStore();
  const [enEdition, setEnEdition] = useState<Repas | null>(null);
  const [resto, setResto] = useState(false);
  const [momentChoisi, setMoment] = useState<Repas['moment'] | null>(null);
  const moment = momentChoisi ?? momentParDefaut(heure, profil?.repasHabituels);
  // Un moment choisi hier soir ne vaut plus ce matin : l'appli reste souvent ouverte d'un jour à l'autre.
  const [jourVu, setJourVu] = useState(auj);
  if (auj !== jourVu) {
    setJourVu(auj);
    setMoment(null);
  }
  const [mode, setMode] = useState<Mode>('photo');
  const [etiquette, setEtiquette] = useState(false); // « Manuel » ouvert depuis un produit introuvable
  const [assiette, setAssiette] = useState<Ingredient[]>([]);
  const [aRefaire, setARefaire] = useState<RepasFavori | null>(null);
  const [annulable, setAnnulable] = useState<ActionAnnulable | null>(null);

  const [choisi, setChoisi] = useState<string | null>(null);
  // Raccourcis de l'accueil (« Repas », « Scanner ») : ouvrent directement le bon mode.
  const { mode: modeDemande, t, partage: partageDemande } = useLocalSearchParams<{ mode?: Mode; t?: string; partage?: string }>();
  const [demandeVue, setDemandeVue] = useState<string | undefined>(undefined);
  if (t !== demandeVue) {
    setDemandeVue(t);
    if (modeDemande && MODES.some((m) => m.valeur === modeDemande)) {
      setMode(modeDemande);
      setChoisi(null);
    }
  }
  // Photo ou texte envoyé par « Partager » depuis une autre appli : `partage` change à chaque envoi.
  const [recus, setRecus] = useState<Partial<Record<'photo' | 'texte', { cle: string; partage: PartageRecu }>>>({});
  useEffect(() => {
    if (!partageDemande) return;
    lirePartage().then((partage) => {
      if (!partage) return;
      const vers = partage.type === 'texte' ? 'texte' : 'photo';
      setRecus((r) => ({ ...r, [vers]: { cle: partageDemande, partage } }));
      setMode(vers);
      setChoisi(null);
    });
  }, [partageDemande]);
  const jour = choisi ?? auj;
  const estAujourdhui = jour === auj;
  // L'objectif qui valait ce jour-là : un jour de pause ne devient pas « au-dessus » une fois la pause finie.
  const kcalVisees = (date: string) => (profil ? objectifDuJour(profil, bilans, date) : 2000);
  const objectif = profil ? { ...objectifMacros(profil, jour), kcal: kcalVisees(jour) } : { kcal: 2000, proteinesG: 120, glucidesG: 230, lipidesG: 67 };
  const objectifKcal = objectif.kcal;
  const semaine = kcalParJour(repas, finSemaineAffichee(jour, auj), 7);
  const libelleJour = estAujourdhui
    ? "aujourd'hui"
    : jour === decalerJour(auj, -1)
      ? 'hier'
      : new Date(`${jour}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const duJour = repas.filter((r) => r.date === jour);
  const totalJour = duJour.reduce((s, r) => s + r.kcal, 0);

  // Pour rajouter vite : favoris d'abord, puis les derniers repas différents, ceux de ce moment de la journée en tête.
  const recents = repasRecents(repas, favoris, 30);
  const rapides: RepasFavori[] = [...favoris, ...[...recents.filter((r) => r.moment === moment), ...recents.filter((r) => r.moment !== moment)].slice(0, 10)];

  const court = (nom: string) => (nom.length > 40 ? `${nom.slice(0, 39)}…` : nom);
  const annoncerAjout = (id: string, nom: string) => {
    toucher('reussi');
    setAnnulable({ texte: `✓ Ajouté : ${court(nom)}`, annuler: () => supprimerRepas(id) });
  };
  const ajouter = (r: RepasFavori) => annoncerAjout(ajouterRepas({ date: jour, moment, nom: r.nom, kcal: r.kcal, proteinesG: r.proteinesG, glucidesG: r.glucidesG, lipidesG: r.lipidesG }), r.nom);
  const supprimer = (r: Repas) => {
    supprimerRepas(r.id);
    setAnnulable({ texte: `Supprimé : ${court(r.nom)}`, annuler: () => remettreRepas(r) });
  };

  // Copie de la veille : tout, ou seulement le moment choisi. On peut annuler juste après.
  const [copie, setCopie] = useState<{ jour: string; ids: string[] } | null>(null);
  const veille = decalerJour(jour, -1);
  const repasVeille = copierRepas(repas, veille, jour);
  const veilleMoment = repasVeille.filter((r) => r.moment === moment);
  const kcalDe = (l: { kcal: number }[]) => Math.round(l.reduce((s, r) => s + r.kcal, 0));
  const nomVeille = estAujourdhui ? 'd’hier' : 'de la veille';
  const copier = (liste: typeof repasVeille) => setCopie({ jour, ids: liste.map((r) => ajouterRepas(r)) });
  const demanderCopie = () =>
    Alert.alert(
      `Copier les repas ${nomVeille} ?`,
      `${repasVeille.map((r) => `• ${r.nom} (${r.kcal} kcal)`).join('\n')}${duJour.length ? `\n\nIls s’ajoutent à ce qui est déjà noté ${libelleJour}.` : ''}`,
      [
        { text: 'Annuler', style: 'cancel' },
        ...(veilleMoment.length && veilleMoment.length < repasVeille.length
          ? [{ text: `Seulement ${MOMENTS.find((m) => m.valeur === moment)?.texte.toLowerCase()} (${kcalDe(veilleMoment)} kcal)`, onPress: () => copier(veilleMoment) }]
          : []),
        { text: `Tout copier (${kcalDe(repasVeille)} kcal)`, onPress: () => copier(repasVeille) },
      ],
    );
  const copiesPresentes = copie?.jour === jour ? copie.ids.filter((id) => repas.some((r) => r.id === id)) : [];

  return (
    <View style={{ flex: 1 }}>
    <Ecran titre="Repas" sousTitre={`${Math.round(totalJour)} / ${objectifKcal} kcal ${libelleJour}`}>
      {/* Les 7 derniers jours, en petit : on touche un jour pour voir ou compléter ses repas. */}
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
          <Pressable accessibilityLabel="Jour précédent" hitSlop={10} onPress={() => setChoisi(decalerJour(jour, -1))} style={{ height: 30, justifyContent: 'center', marginBottom: 17 }}>
            <Texte type="gras" couleur={C.accent}>
              ‹
            </Texte>
          </Pressable>
          {semaine.map((d) => {
            const ratio = Math.min(d.kcal / (kcalVisees(d.date) * 1.3), 1);
            const selection = d.date === jour;
            return (
              <Pressable
                key={d.date}
                accessibilityLabel={`Voir les repas du ${d.date}`}
                onPress={() => setChoisi(d.date === auj ? null : d.date)}
                style={{ flex: 1, alignItems: 'center', gap: 3 }}>
                <View style={{ width: '100%', height: 30, justifyContent: 'flex-end', backgroundColor: C.backgroundSelected, borderRadius: 5, overflow: 'hidden', borderWidth: selection ? 2 : 0, borderColor: C.text }}>
                  <View style={{ height: `${ratio * 100}%`, backgroundColor: d.kcal > kcalVisees(d.date) ? C.danger : C.accent }} />
                </View>
                <Texte type="petit" style={{ fontSize: 11, lineHeight: 14 }} couleur={selection ? C.text : C.textSecondary}>
                  {new Date(`${d.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}
                </Texte>
              </Pressable>
            );
          })}
          <Pressable accessibilityLabel="Jour suivant" hitSlop={10} disabled={estAujourdhui} onPress={() => setChoisi(decalerJour(jour, 1) === auj ? null : decalerJour(jour, 1))} style={{ height: 30, justifyContent: 'center', marginBottom: 17, opacity: estAujourdhui ? 0.25 : 1 }}>
            <Texte type="gras" couleur={C.accent}>
              ›
            </Texte>
          </Pressable>
        </View>
        {!estAujourdhui && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Texte type="petit" couleur={C.text} style={{ flex: 1 }}>
              Tu ajoutes un repas oublié ({libelleJour}).
            </Texte>
            <Pressable onPress={() => setChoisi(null)} hitSlop={8}>
              <Texte type="gras" couleur={C.accent}>
                Revenir à aujourd’hui
              </Texte>
            </Pressable>
          </View>
        )}
      </View>
      <BudgetRepas profil={profil} jour={jour} duJour={duJour} objectif={objectif} moment={moment} estAujourdhui={estAujourdhui} habituels={repasHabituels(profil)} />
      <Choix valeur={moment} onChange={setMoment} options={MOMENTS} />
      {moment === 'boisson' && <CarteBoissons jour={jour} onAjoute={annoncerAjout} />}
      <Segments
        valeur={mode}
        onChange={(m) => {
          setMode(m);
          setEtiquette(false);
        }}
        options={[...MODES]}
      />

      {rapides.length > 0 && (
        <View style={{ gap: 6 }}>
          <Texte type="label">{favoris.length ? 'FAVORIS ET REPAS RÉCENTS' : 'REFAIRE UN REPAS RÉCENT'}</Texte>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {rapides.map((r) => {
              const favori = estFavori(favoris, r.nom);
              return (
                <View key={r.nom.toLowerCase()} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.backgroundElement, borderColor: favori ? C.jaune : C.bordure, borderWidth: 1, borderRadius: 14, maxWidth: 230 }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Refaire ${r.nom}`} onPress={() => setARefaire(r)} style={{ flexShrink: 1, paddingLeft: 12, paddingVertical: 8 }}>
                    <Texte type="gras" style={{ fontSize: 14 }}>
                      {r.nom.length > 28 ? `${r.nom.slice(0, 27)}…` : r.nom}
                    </Texte>
                    <Texte type="petit" couleur={C.accent}>
                      + {r.kcal} kcal
                    </Texte>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={favori ? `Retirer ${r.nom} des favoris` : `Mettre ${r.nom} en favori`}
                    onPress={() => basculerFavori(r)}
                    style={{ width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Texte type="chiffre" couleur={favori ? C.jaune : C.textSecondary}>
                      {favori ? '★' : '☆'}
                    </Texte>
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {copiesPresentes.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Texte type="petit" couleur={C.accent} style={{ flex: 1 }}>
            ✓ {copiesPresentes.length} repas copié{copiesPresentes.length > 1 ? 's' : ''}
          </Texte>
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={() => {
              copiesPresentes.forEach(supprimerRepas);
              setCopie(null);
            }}>
            <Texte type="gras" couleur={C.accent}>
              Annuler la copie
            </Texte>
          </Pressable>
        </View>
      ) : (
        repasVeille.length > 0 && (
          <Pressable
            accessibilityRole="button"
            onPress={demanderCopie}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.backgroundElement, borderColor: C.bordure, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, opacity: pressed ? 0.75 : 1 })}>
            <Texte>📋</Texte>
            <Texte type="gras" style={{ flex: 1 }}>
              Copier les repas {nomVeille}
            </Texte>
            <Texte type="petit">{kcalDe(repasVeille)} kcal</Texte>
          </Pressable>
        )
      )}

      {mode === 'scan' ? (
        <ScannerProduit
          reste={estAujourdhui ? Math.round(objectifKcal - totalJour) : null}
          onValider={ajouter}
          onManuel={() => {
            setEtiquette(true);
            setMode('manuel');
          }}
        />
      ) : mode === 'aliments' ? (
        <>
          {disponible('recettes-maison') && <RecettesMaison detail={`${libelleMoment(moment)}, ${libelleJour}`} onValider={ajouter} onSupprimee={setAnnulable} />}
          <Assiette assiette={assiette} onChange={setAssiette} dejaNotes={[...favoris, ...repasRecents(repas, favoris, Infinity)]} onRefaire={setARefaire} onValider={ajouter} />
        </>
      ) : mode === 'manuel' ? (
        <SaisieManuelle key={String(etiquette)} etiquette={etiquette} onValider={ajouter} />
      ) : null}
      {/* Gardés en place quand on change d'onglet : une analyse en cours n'est pas perdue. */}
      {(['photo', 'texte'] as const).map((m) => (
        <View key={m} style={{ display: mode === m ? 'flex' : 'none' }}>
          <EstimationRepas key={recus[m]?.cle ?? ''} mode={m} partage={recus[m]?.partage} onValider={ajouter} />
        </View>
      ))}

      {estAujourdhui && (
        <Pressable
          onPress={() => setResto(true)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.backgroundElement, borderColor: C.orange, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 }}>
          <Texte>🍽️</Texte>
          <Texte type="gras" style={{ flex: 1 }}>
            Au restaurant ? Le coach t’aide à choisir
          </Texte>
          <Texte type="gras" couleur={C.orange}>›</Texte>
        </Pressable>
      )}
      {estAujourdhui && disponible('gros-repas') && <LigneGrosRepas />}
      <ModeRestaurant visible={resto} onFermer={() => setResto(false)} />

      {MOMENTS.map((m) => {
        const liste = duJour.filter((r) => r.moment === m.valeur);
        if (liste.length === 0) return null;
        return (
          <Carte key={m.valeur}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Texte type="label">{m.texte.toUpperCase()}</Texte>
              <Texte type="label" couleur={C.accent}>
                {liste.reduce((s, r) => s + r.kcal, 0)} KCAL
              </Texte>
            </View>
            {liste.map((r) => (
              <Pressable
                key={r.id}
                onPress={() => setEnEdition(r)}
                onLongPress={() => supprimer(r)}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Texte style={{ flex: 1 }}>{r.nom}</Texte>
                  <Texte couleur={C.textSecondary}>✎</Texte>
                </View>
                <Texte type="petit">
                  {r.kcal} kcal · P {r.proteinesG} g · G {r.glucidesG} g · L {r.lipidesG} g
                </Texte>
              </Pressable>
            ))}
          </Carte>
        );
      })}
      {duJour.length === 0 && !estAujourdhui && <Texte type="petit">Aucun repas noté ce jour-là.</Texte>}
      {duJour.length > 0 && <Texte type="petit">Touche un repas pour le corriger, appui long pour le supprimer.</Texte>}
      <ModifierRepas
        repas={enEdition}
        moments={MOMENTS}
        onFermer={() => setEnEdition(null)}
        onEnregistrer={(id, changements) => {
          modifierRepas(id, changements);
          setEnEdition(null);
        }}
        onDupliquer={(r) => {
          annoncerAjout(ajouterRepas(r), r.nom);
          setEnEdition(null);
        }}
        onSupprimer={() => {
          if (enEdition) supprimer(enEdition);
          setEnEdition(null);
        }}
      />
      <PortionRepas
        titre="Refaire ce repas"
        repas={aRefaire}
        detail={`${libelleMoment(moment)}, ${libelleJour}`}
        onFermer={() => setARefaire(null)}
        onAjouter={(r) => {
          ajouter(r);
          setARefaire(null);
        }}
      />
    </Ecran>
    <BandeauAnnuler action={annulable} onFin={() => setAnnulable(null)} />
    </View>
  );
}
