// Carte « Sauvegarde » du Profil : exporter toutes les données dans un fichier, et les restaurer.
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Bouton, C, Carte, Texte } from '@/components/ui';
import { decalerJour } from '@/lib/suivi';
import { creerSauvegarde, dateFr, lireSauvegarde, nomFichierSauvegarde, phraseResume, resumer, type Lecture } from '@/lib/sauvegarde';
import { choisirFichier, partagerFichier } from '@/lib/sauvegarde-fichier';
import { aujourdhui, useStore } from '@/lib/store';

type Message = { type: 'ok' | 'attention' | 'erreur'; texte: string } | null;
type LectureOk = Extract<Lecture, { ok: true }>;

export function CarteSauvegarde() {
  const store = useStore();
  const { profil, repas, pesees, bilans, seancesFaites, eauMl, pas, santeConnectee, derniereSauvegarde, restaurer, noterSauvegarde } = store;
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [aConfirmer, setAConfirmer] = useState<LectureOk | null>(null);

  const actuelles = { profil, repas, pesees, bilans, seancesFaites, eauMl, pas, santeConnectee, derniereSauvegarde };
  const resumeActuel = resumer(actuelles);
  const rienASauver = !profil && !repas.length && !pesees.length;
  const enRetard = !rienASauver && (!derniereSauvegarde || derniereSauvegarde < decalerJour(aujourdhui(), -7));

  const exporter = async () => {
    setOccupe(true);
    setMessage(null);
    setAConfirmer(null);
    try {
      const jour = aujourdhui();
      const resultat = await partagerFichier(nomFichierSauvegarde(jour), creerSauvegarde({ ...actuelles, derniereSauvegarde: jour }));
      if (resultat === 'annule') return;
      if (resultat === 'impossible') {
        setMessage({ type: 'erreur', texte: 'Ce téléphone ne permet pas de partager un fichier.' });
        return;
      }
      noterSauvegarde(jour);
      setMessage({
        type: 'ok',
        texte: 'Sauvegarde prête ✓ Range-la dans Google Drive ou envoie-la-toi sur WhatsApp / par mail pour la retrouver si tu changes de téléphone.',
      });
    } catch {
      setMessage({ type: 'erreur', texte: 'La sauvegarde a échoué. Réessaie.' });
    } finally {
      setOccupe(false);
    }
  };

  const choisir = async () => {
    setOccupe(true);
    setMessage(null);
    setAConfirmer(null);
    try {
      const texte = await choisirFichier();
      if (texte === null) return;
      const lu = lireSauvegarde(texte);
      if (lu.ok) setAConfirmer(lu);
      else setMessage({ type: 'erreur', texte: lu.erreur });
    } catch {
      setMessage({ type: 'erreur', texte: 'Impossible de lire ce fichier. Réessaie, ou télécharge-le d’abord sur le téléphone.' });
    } finally {
      setOccupe(false);
    }
  };

  const confirmer = () => {
    if (!aConfirmer) return;
    restaurer(aConfirmer.donnees);
    setAConfirmer(null);
    setMessage({
      type: 'ok',
      texte: `Données restaurées ✓ ${phraseResume(aConfirmer.resume)}. Pense à remettre ta clé Gemini (elle n’est jamais dans la sauvegarde) et, si besoin, à reconnecter Santé.`,
    });
  };

  const couleur = message?.type === 'ok' ? C.accent : message?.type === 'attention' ? C.jaune : C.danger;

  return (
    <Carte accent={enRetard ? C.orange : undefined}>
      <Texte type="label">SAUVEGARDE DE MES DONNÉES</Texte>
      <Texte type="petit">
        Tes repas, pesées et séances sont rangés seulement dans ce téléphone. Fais une sauvegarde de temps en temps : si tu perds ou changes de
        téléphone, tu pourras tout récupérer.
      </Texte>
      <Texte type="gras" couleur={enRetard ? C.orange : C.textSecondary}>
        {derniereSauvegarde ? `Dernière sauvegarde : ${dateFr(derniereSauvegarde)}` : 'Aucune sauvegarde pour l’instant'}
        {enRetard ? ' · pense à en refaire une' : ''}
      </Texte>

      {occupe ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 12 }}>
          <ActivityIndicator color={C.accent} />
          <Texte>Un instant…</Texte>
        </View>
      ) : (
        <>
          <Bouton titre="Sauvegarder mes données" onPress={exporter} desactive={rienASauver} />
          <Bouton titre="Restaurer une sauvegarde" secondaire onPress={choisir} />
        </>
      )}

      {aConfirmer && (
        <View style={{ backgroundColor: C.backgroundSelected, borderRadius: 12, padding: 12, gap: 8 }}>
          <Texte type="gras">Remplacer les données de ce téléphone ?</Texte>
          <Texte type="petit">
            Sauvegarde{aConfirmer.creeLe ? ` du ${dateFr(aConfirmer.creeLe)}` : ''} : {phraseResume(aConfirmer.resume)}.
          </Texte>
          {!rienASauver && (
            <Texte type="petit" couleur={C.orange}>
              Ce qui est dans le téléphone maintenant ({phraseResume(resumeActuel)}) sera effacé.
            </Texte>
          )}
          <Bouton titre="Oui, restaurer" onPress={confirmer} />
          <Bouton titre="Annuler" secondaire onPress={() => setAConfirmer(null)} />
        </View>
      )}

      {message && (
        <Texte type="gras" couleur={couleur}>
          {message.texte}
        </Texte>
      )}
    </Carte>
  );
}
