import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';

import { C, Texte } from '@/components/ui';
import { HAUTEUR, LARGEUR, SOL, poseAuTemps, squelette, type Animation, type Point } from '@/lib/animations-exercices';

const PROCHE = C.accent; // membres du côté qu'on voit
const LOIN = '#5E7A1E'; // membres de l'autre côté, plus sombres
const DECOR = '#3A3F47'; // banc, table, machine
const OBJET = '#9AA3AD'; // haltères, barre, câbles

function Os({ a, b, couleur, epaisseur = 7 }: { a: Point; b: Point; couleur: string; epaisseur?: number }) {
  return <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={couleur} strokeWidth={epaisseur} strokeLinecap="round" />;
}

/** Bonhomme animé en boucle qui montre le mouvement. Appuyer dessus met en pause. */
export function AnimationExercice({ animation }: { animation: Animation }) {
  const [ms, setMs] = useState(0);
  const [pause, setPause] = useState(false);
  const depart = useRef<number | null>(null);
  const decalage = useRef(0);

  useEffect(() => {
    if (pause) return;
    let id = 0;
    depart.current = null;
    const tic = (maintenant: number) => {
      if (depart.current === null) depart.current = maintenant - decalage.current;
      decalage.current = maintenant - depart.current;
      setMs(decalage.current);
      id = requestAnimationFrame(tic);
    };
    id = requestAnimationFrame(tic);
    return () => cancelAnimationFrame(id);
  }, [pause]);

  const { pose, texte } = poseAuTemps(animation, ms);
  const s = squelette(pose);

  return (
    <Pressable onPress={() => setPause((p) => !p)} accessibilityRole="button" accessibilityLabel={pause ? 'Relancer l’animation' : 'Mettre l’animation en pause'}>
      <View style={{ backgroundColor: C.background, borderRadius: 12, borderWidth: 1, borderColor: C.bordure, paddingVertical: 6, alignItems: 'center' }}>
        <Svg width="100%" style={{ aspectRatio: LARGEUR / HAUTEUR, maxHeight: 220 }} viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}>
          {animation.decor?.map((d, i) =>
            d.type === 'rect' ? (
              <Rect key={i} x={d.x} y={d.y} width={d.l} height={d.h} rx={2} fill={DECOR} />
            ) : (
              <Os key={i} a={d.de} b={d.a} couleur={DECOR} epaisseur={d.epaisseur ?? 4} />
            ),
          )}
          <Line x1={8} y1={SOL + 3} x2={LARGEUR - 8} y2={SOL + 3} stroke={C.bordure} strokeWidth={3} strokeLinecap="round" />
          {animation.cables?.map((c, i) => (
            <Os key={i} a={c.de} b={s[c.vers]} couleur={OBJET} epaisseur={1.5} />
          ))}
          <Os a={s.hanche} b={s.genouB} couleur={LOIN} />
          <Os a={s.genouB} b={s.chevilleB} couleur={LOIN} />
          <Os a={s.chevilleB} b={s.orteilB} couleur={LOIN} epaisseur={5} />
          <Os a={s.epaule} b={s.coudeB} couleur={LOIN} epaisseur={6} />
          <Os a={s.coudeB} b={s.mainB} couleur={LOIN} epaisseur={6} />
          <Os a={s.hanche} b={s.epaule} couleur={PROCHE} epaisseur={9} />
          <Os a={s.epaule} b={s.cou} couleur={PROCHE} epaisseur={6} />
          <Circle cx={s.tete.x} cy={s.tete.y} r={8} fill={PROCHE} />
          <Os a={s.hanche} b={s.genouA} couleur={PROCHE} />
          <Os a={s.genouA} b={s.chevilleA} couleur={PROCHE} />
          <Os a={s.chevilleA} b={s.orteilA} couleur={PROCHE} epaisseur={5} />
          <Os a={s.epaule} b={s.coudeA} couleur={PROCHE} epaisseur={6} />
          <Os a={s.coudeA} b={s.mainA} couleur={PROCHE} epaisseur={6} />
          {animation.objets?.map((o, i) => {
            const p = s[o.sur];
            if (o.forme === 'disque')
              return <Circle key={i} cx={p.x} cy={p.y} r={11} fill="none" stroke={OBJET} strokeWidth={4} />;
            return <Circle key={i} cx={p.x} cy={p.y} r={o.forme === 'haltere' ? 6 : 4.5} fill={OBJET} />;
          })}
        </Svg>
        <Texte type="petit" couleur={pause ? C.textSecondary : C.text}>
          {pause ? '⏸ En pause · touche pour relancer' : texte}
        </Texte>
      </View>
    </Pressable>
  );
}
