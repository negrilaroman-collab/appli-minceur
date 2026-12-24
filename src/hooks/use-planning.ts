// Menus de la semaine, enregistrés sur le téléphone (clé à part, pour ne pas toucher aux autres données).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import type { Planning } from '@/lib/planning';

const CLE = 'appli-minceur/planning-v1';

/** Toujours une fonction : un article coché pendant que l'IA répond n'est pas perdu. */
export type ModifierPlanning = (f: (p: Planning | null) => Planning | null) => void;

export function usePlanning(): readonly [Planning | null, ModifierPlanning] {
  const [planning, setPlanning] = useState<Planning | null>(null);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(CLE)
      .then((b) => b && setPlanning(JSON.parse(b)))
      .catch(() => {})
      .finally(() => setPret(true));
  }, []);

  useEffect(() => {
    if (pret && planning) AsyncStorage.setItem(CLE, JSON.stringify(planning)).catch(() => {});
  }, [planning, pret]);

  const modifier = useCallback<ModifierPlanning>((f) => setPlanning(f), []);
  return [planning, modifier];
}
