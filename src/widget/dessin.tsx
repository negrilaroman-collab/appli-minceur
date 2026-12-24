'use no memo';
// ^ Le widget n'est pas dessiné par React : la bibliothèque appelle ces fonctions elle-même, et le
//   compilateur React y ajouterait des hooks qui planteraient.

// Dessin des deux widgets. Seuls leur nom et leur taille sont dans app.json (donc dans l'APK) :
// tout ce qui est ici peut changer par une mise à jour à distance.
import Constants from 'expo-constants';
import type { ReactElement } from 'react';
import { FlexWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import { Colors } from '@/constants/theme';
import type { ResumeWidget } from '@/lib/widget-resume';

const C = Colors.dark as Record<keyof typeof Colors.dark, ColorProp>;
const schema = Constants.expoConfig?.scheme;
/** Ouvre une page de l'appli. `t` change à chaque dessin : la page sait que la demande est nouvelle. */
const lien = (page: string) => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `${Array.isArray(schema) ? schema[0] : schema}://${page}t=${Date.now()}` } });

function Jauge({ part, couleur }: { part: number; couleur: ColorProp }) {
  const plein = Math.round(Math.min(1, Math.max(0, part)) * 100);
  return (
    <FlexWidget style={{ width: 'match_parent', height: 6, flexDirection: 'row', borderRadius: 3, backgroundColor: C.backgroundSelected, overflow: 'hidden' }}>
      <FlexWidget style={{ flex: plein, height: 6, backgroundColor: couleur }} />
      <FlexWidget style={{ flex: 100 - plein, height: 6 }} />
    </FlexWidget>
  );
}

function BoutonWidget({ texte, page, principal }: { texte: string; page: string; principal?: boolean }) {
  return (
    <FlexWidget
      {...lien(page)}
      accessibilityLabel={texte}
      style={{ flex: 1, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: principal ? C.accent : C.backgroundSelected }}>
      <TextWidget text={texte} maxLines={1} allowFontScaling={false} style={{ fontSize: 13, fontWeight: 'bold', color: principal ? C.accentText : C.text }} />
    </FlexWidget>
  );
}

const titreReste = (r: ResumeWidget) => (r.resteKcal >= 0 ? 'kcal restantes' : 'kcal en plus');
const couleurReste = (r: ResumeWidget) => (r.resteKcal >= 0 ? C.accent : C.orange);
const cadre = { height: 'match_parent', width: 'match_parent', backgroundColor: C.background, borderRadius: 22, padding: 14, justifyContent: 'space-between' } as const;

function SansProfil() {
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ ...cadre, justifyContent: 'center' }}>
      <TextWidget text="Ouvre l’appli pour créer ton profil" allowFontScaling={false} style={{ fontSize: 14, color: C.text }} />
    </FlexWidget>
  );
}

function PetitWidget({ r }: { r: ResumeWidget }) {
  return (
    <FlexWidget {...lien('repas?')} accessibilityLabel={`${Math.abs(r.resteKcal)} ${titreReste(r)}`} style={cadre}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
        <TextWidget text={String(Math.abs(r.resteKcal))} maxLines={1} allowFontScaling={false} style={{ width: 'match_parent', adjustsFontSizeToFit: true, fontSize: 34, fontWeight: 'bold', color: couleurReste(r) }} />
        <TextWidget text={titreReste(r)} maxLines={1} allowFontScaling={false} style={{ fontSize: 12, color: C.textSecondary }} />
      </FlexWidget>
      <Jauge part={r.kcal / r.objectifKcal} couleur={couleurReste(r)} />
    </FlexWidget>
  );
}

function GrandWidget({ r }: { r: ResumeWidget }) {
  return (
    <FlexWidget clickAction="OPEN_APP" style={cadre}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text={String(Math.abs(r.resteKcal))} maxLines={1} allowFontScaling={false} style={{ fontSize: 30, fontWeight: 'bold', color: couleurReste(r) }} />
          <TextWidget text={titreReste(r)} maxLines={1} allowFontScaling={false} style={{ fontSize: 12, color: C.textSecondary }} />
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-end' }}>
          <TextWidget text={`Protéines ${r.proteinesG} / ${r.objectifProteinesG} g`} maxLines={1} allowFontScaling={false} style={{ fontSize: 13, color: C.text }} />
          <TextWidget text={`Eau ${r.eauL} / ${r.objectifEauL} L`} maxLines={1} allowFontScaling={false} style={{ fontSize: 13, color: C.text, marginTop: 4 }} />
        </FlexWidget>
      </FlexWidget>
      <Jauge part={r.kcal / r.objectifKcal} couleur={couleurReste(r)} />
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', flexGap: 8 }}>
        <BoutonWidget texte="📷 Photo" page="repas?mode=photo&" principal />
        <BoutonWidget texte="Scanner" page="repas?mode=scan&" />
        <BoutonWidget texte="Sport" page="sport?" />
      </FlexWidget>
    </FlexWidget>
  );
}

export function dessinerWidget(nom: string, resume: ResumeWidget | null): ReactElement {
  if (!resume) return <SansProfil />;
  return nom === 'Journee' ? <GrandWidget r={resume} /> : <PetitWidget r={resume} />;
}
