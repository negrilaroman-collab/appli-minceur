// Carte « Sauvegarde » du Profil : exporter toutes les données dans un fichier, et les restaurer.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Bouton, C, Carte, Texte } from '@/components/ui';
import { extraireDonnees } from '@/lib/donnees';
import { demanderAutorisation } from '@/lib/notifications';
import { decalerJour } from '@/lib/suivi';
import { creerSauvegarde, dateFr, lireSauvegarde, nomFichierSauvegarde, phraseResume, resumer, type Lecture } from '@/lib/sauvegarde';
import { choisirFichier, partagerFichier } from '@/lib/sauvegarde-fichier';
import { aujourdhui, useStore } from '@/lib/store';

type Message = { type: 'ok' | 'attention' | 'erreur'; texte: string } | null;
type LectureOk = Extract<Lecture, { ok: true }>;

/** Exporte les données par le menu de partage. `null` si la personne a annulé. */
function useExport(): () => Promise<Message> {
  const store = useStore();
  return async () => {
    try {
      const jour = aujourdhui();
      const resultat = await partagerFichier(nomFichierSauvegarde(jour), creerSauvegarde({ ...extraireDonnees(store), derniereSauvegarde: jour }));
      if (resultat === 'annule') return null;
      if (resultat === 'impossible') return { type: 'erreur', texte: 'Ce téléphone ne permet pas de partager un fichier.' };
      store.noterSauvegarde(jour);
      return {
        type: 'ok',
        texte: 'Sauvegarde prête ✓ Range-la dans Google Drive ou envoie-la-toi sur WhatsApp / par mail pour la retrouver si tu changes de téléphone.',
      };
    } catch {
      return { type: 'erreur', texte: 'La sauvegarde a échoué. Réessaie.' };
    }
  };
}

const CLE_REPORT = 'appli-minceur/sauvegarde-reportee';

/** Rappel sur l'accueil quand la dernière sauvegarde a plus de 14 jours. « Plus tard » le cache 3 jours. */
export function BandeauSauvegarde() {
  const { jour, repas, derniereSauvegarde } = useStore();
  const exporterDonnees = useExport();
  const [reporte, setReporte] = useState<string | null>(null); // null = pas encore lu
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(CLE_REPORT).then((v) => setReporte(v ?? ''), () => setReporte(''));
  }, []);

  const assezDeDonnees = new Set(repas.map((r) => r.date)).size >= 3;
  const enRetard = !derniereSauvegarde || derniereSauvegarde < decalerJour(jour, -14);
  if (reporte === null || !assezDeDonnees || !enRetard || reporte > decalerJour(jour, -3)) return null;

  const sauvegarder = async () => {
    setOccupe(true);
    setErreur('');
    const m = await exporterDonnees();
    if (m?.type === 'erreur') setErreur(m.texte);
    setOccupe(false);
  };
  const plusTard = () => {
    setReporte(jour);
    AsyncStorage.setItem(CLE_REPORT, jour).catch(() => {});
  };

  return (
    <Carte accent={C.orange}>
      <Texte type="gras">💾 Mets tes données à l’abri</Texte>
      <Texte type="petit">
        {derniereSauvegarde ? `Ta dernière sauvegarde date du ${dateFr(derniereSauvegarde)}.` : 'Tu n’as encore aucune sauvegarde.'} Si tu perds ton téléphone, elle te rend tes repas, pesées, séances et réglages.
      </Texte>
      {erreur !== '' && <Texte couleur={C.danger}>{erreur}</Texte>}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Bouton titre="Sauvegarder" onPress={sauvegarder} desactive={occupe} />
        </View>
        <View style={{ flex: 1 }}>
          <Bouton titre="Plus tard" secondaire onPress={plusTard} />
        </View>
      </View>
    </Carte>
  );
}

export function CarteSauvegarde() {
  const store = useStore();
  const { jour, profil, repas, pesees, derniereSauvegarde, restaurer } = store;
  const exporterDonnees = useExport();
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [aConfirmer, setAConfirmer] = useState<LectureOk | null>(null);

  const actuelles = extraireDonnees(store);
  const resumeActuel = resumer(actuelles);
  const rienASauver = !profil && !repas.length && !pesees.length;
  const enRetard = !rienASauver && (!derniereSauvegarde || derniereSauvegarde < decalerJour(jour, -7));

  const exporter = async () => {
    setOccupe(true);
    setMessage(null);
    setAConfirmer(null);
    setMessage(await exporterDonnees());
    setOccupe(false);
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
    // Nouveau téléphone : les rappels restaurés ont besoin de l'autorisation d'Android.
    if (Object.values(aConfirmer.donnees.rappels ?? {}).some((r) => r.actif)) demanderAutorisation().catch(() => {});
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
        téléphone, tu pourras les récupérer. Les photos de progression, les menus et la conversation du coach n’y sont pas.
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
