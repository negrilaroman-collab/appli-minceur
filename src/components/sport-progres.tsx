// Onglet « Progrès » du Sport : la semaine, les 8 dernières semaines, les records, les trophées et le journal.
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { CourbeMesures } from '@/components/courbe-mesures';
import { C, Carte, Repli, Texte } from '@/components/ui';
import { datesSeances, records, semainesSport, serieSemaines, trophees, type SeanceNotee } from '@/lib/journal-sport';
import { disponible } from '@/lib/essai';
import { enSecondes, recordsReps, texteReps } from '@/lib/reps';
import { kgTexte } from '@/lib/seance-guidee';
import { useStore } from '@/lib/store';
import { decalerJour } from '@/lib/suivi';

const jourMois = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const heures = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`);
const ICONES: Record<SeanceNotee['type'], string> = { muscu: '💪', cardio: '🏃', souplesse: '🧘', activite: '⭐' };

export function SportProgres({ jour }: { jour: string }) {
  const { journalSport, seancesFaites, historiqueCharges, historiqueReps, charges, supprimerSeanceNotee } = useStore();
  const [choisie, setChoisie] = useState<number | null>(null);
  const [toutVoir, setToutVoir] = useState(false);
  const journal = journalSport ?? [];
  const semaines = semainesSport(journal, seancesFaites, jour);
  const cette = semaines[semaines.length - 1];
  const dates = datesSeances(journal, seancesFaites, jour);
  const serie = serieSemaines(dates, jour);
  // Charges et répétitions dans une seule liste ; un exercice fait des deux façons a deux lignes.
  const repsNotees = disponible('reps-sans-materiel');
  const [courbe, setCourbe] = useState<string | null>(null);
  const liste = [
    ...records(historiqueCharges ?? {}, charges ?? {}).map((r) => ({
      cle: `kg:${r.nom}`,
      nom: r.nom,
      date: r.record.date,
      meilleur: `${kgTexte(r.record.kg)} kg`,
      progres: r.progresKg,
      gain: `${kgTexte(r.progresKg)} kg`,
      unite: 'kg',
      points: (historiqueCharges?.[r.nom] ?? []).map((p) => ({ date: p.date, cm: p.kg })),
    })),
    ...(repsNotees ? recordsReps(historiqueReps ?? {}) : []).map((r) => ({
      cle: `reps:${r.nom}`,
      nom: r.nom,
      date: r.record.date,
      meilleur: texteReps(r.nom, r.record.n),
      progres: r.progres,
      gain: texteReps(r.nom, r.progres),
      unite: enSecondes(r.nom) ? 's' : 'reps',
      points: (historiqueReps?.[r.nom] ?? []).map((p) => ({ date: p.date, cm: p.n })),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const gagnes = trophees(dates.length, serie, journal.reduce((t, s) => t + s.dureeMin, 0), liste.filter((r) => r.progres > 0).length, repsNotees ? 'Un record battu' : undefined);
  const max = Math.max(3, ...semaines.map((s) => s.seances));
  const vue = semaines[choisie ?? semaines.length - 1];
  const recentes = [...journal].reverse().sort((a, b) => b.date.localeCompare(a.date));

  const retirer = (s: SeanceNotee) =>
    Alert.alert('Retirer du journal ?', `${s.titre} du ${jourMois(s.date)}${s.cle ? ' : la séance sera aussi décochée du programme.' : ''}`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: () => supprimerSeanceNotee(s.id) },
    ]);

  return (
    <>
      <Carte>
        <Texte type="label">CETTE SEMAINE</Texte>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chiffre valeur={String(cette.seances)} libelle={cette.seances > 1 ? 'séances' : 'séance'} />
          <Chiffre valeur={heures(cette.minutes)} libelle="de sport" />
          <Chiffre valeur={String(cette.kcal)} libelle="kcal environ" />
        </View>
        <Texte type="petit">
          {serie >= 2
            ? `🔥 ${serie} semaines de suite avec au moins 2 séances. Continue !`
            : 'Vise 2 séances par semaine : c’est la régularité qui fait la différence.'}
        </Texte>
      </Carte>

      <Carte>
        <Texte type="label">SÉANCES PAR SEMAINE</Texte>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
          {semaines.map((s, i) => {
            const active = s === vue;
            return (
              <Pressable
                key={s.lundi}
                accessibilityRole="button"
                accessibilityLabel={`Semaine du ${jourMois(s.lundi)} : ${s.seances} séances`}
                onPress={() => setChoisie(i)}
                style={{ flex: 1, alignItems: 'center', gap: 4, height: 124, justifyContent: 'flex-end' }}>
                <Texte type="petit" couleur={active ? C.text : C.textSecondary}>
                  {s.seances || ''}
                </Texte>
                <View style={{ width: '70%', maxWidth: 24, height: s.seances ? (s.seances / max) * 76 : 2, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: s.seances ? C.accent : C.bordure, opacity: active ? 1 : 0.55 }} />
                <Texte type="petit" style={{ fontSize: 10, lineHeight: 14 }} couleur={active ? C.text : C.textSecondary}>
                  {jourMois(s.lundi)}
                </Texte>
              </Pressable>
            );
          })}
        </View>
        <Texte type="petit">
          Du {jourMois(vue.lundi)} au {jourMois(decalerJour(vue.lundi, 6))} : {vue.seances} séance{vue.seances > 1 ? 's' : ''}
          {vue.minutes ? `, ${heures(vue.minutes)}, environ ${vue.kcal} kcal` : ''}.
        </Texte>
      </Carte>

      <Carte>
        <Texte type="label">MES RECORDS</Texte>
        {liste.length === 0 ? (
          <Texte type="petit">
            {repsNotees
              ? 'Pendant la séance guidée, note ta charge ou ta meilleure série : tes records s’affichent ici.'
              : 'Avec des haltères ou à la salle, note ta charge pendant la séance guidée : tes records s’affichent ici.'}
          </Texte>
        ) : (
          liste.map((r) => {
            const aCourbe = repsNotees && r.points.length > 1;
            const ouverte = aCourbe && courbe === r.cle;
            return (
              <View key={r.cle}>
                <Pressable
                  disabled={!aCourbe}
                  accessibilityRole={aCourbe ? 'button' : undefined}
                  accessibilityState={aCourbe ? { expanded: ouverte } : undefined}
                  onPress={() => setCourbe(ouverte ? null : r.cle)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
                  <View style={{ flex: 1 }}>
                    <Texte>{r.nom}</Texte>
                    <Texte type="petit">
                      le {jourMois(r.date)}
                      {r.progres > 0 ? ` · +${r.gain} depuis le début` : ''}
                    </Texte>
                  </View>
                  <Texte type="gras">
                    {r.progres > 0 ? '🏆 ' : ''}
                    {r.meilleur}
                  </Texte>
                  {aCourbe && <Texte couleur={C.textSecondary}>{ouverte ? '▴' : '▾'}</Texte>}
                </Pressable>
                {ouverte && <CourbeMesures liste={r.points} unite={r.unite} />}
              </View>
            );
          })
        )}
      </Carte>

      <Carte>
        <Texte type="label">
          TROPHÉES {gagnes.filter((t) => t.fait >= t.but).length}/{gagnes.length}
        </Texte>
        {gagnes.map((t) => {
          const ok = t.fait >= t.but;
          return (
            <View key={t.titre} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 3 }}>
              <Texte style={{ fontSize: 20, opacity: ok ? 1 : 0.35 }}>{t.icone}</Texte>
              <View style={{ flex: 1 }}>
                <Texte type={ok ? 'gras' : 'normal'} couleur={ok ? C.text : C.textSecondary}>
                  {t.titre}
                </Texte>
              </View>
              <Texte type="petit" couleur={ok ? C.accent : C.textSecondary}>
                {ok ? 'gagné ✓' : `${t.fait} / ${t.but}`}
              </Texte>
            </View>
          );
        })}
      </Carte>

      <Repli icone="📓" titre="Journal" resume={`${journal.length} noté${journal.length > 1 ? 's' : ''}`}>
        <Carte>
          {recentes.length === 0 && <Texte type="petit">Tes séances et activités s’ajoutent ici toutes seules.</Texte>}
          {recentes.slice(0, toutVoir ? undefined : 10).map((s) => (
            <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Texte>{ICONES[s.type]}</Texte>
              <View style={{ flex: 1 }}>
                <Texte>{s.titre}</Texte>
                <Texte type="petit">
                  {jourMois(s.date)} · {s.dureeMin} min · {s.kcal} kcal
                </Texte>
              </View>
              <Pressable onPress={() => retirer(s)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Retirer ${s.titre}`}>
                <Texte type="gras" couleur={C.textSecondary}>
                  ✕
                </Texte>
              </Pressable>
            </View>
          ))}
          {recentes.length > 10 && !toutVoir && (
            <Pressable onPress={() => setToutVoir(true)} hitSlop={8} accessibilityRole="button">
              <Texte type="gras" couleur={C.cyan}>
                Tout voir ({recentes.length})
              </Texte>
            </Pressable>
          )}
        </Carte>
      </Repli>
    </>
  );
}

function Chiffre({ valeur, libelle }: { valeur: string; libelle: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.background, borderRadius: 14, padding: 10 }}>
      <Texte type="chiffre">{valeur}</Texte>
      <Texte type="petit">{libelle}</Texte>
    </View>
  );
}
