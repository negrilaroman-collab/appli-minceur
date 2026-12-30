// Recherche d'un produit par code-barres dans Open Food Facts (gratuit, sans clé).
import { Platform } from 'react-native';

import { lireProduit, type Produit } from './produit';

const CHAMPS = [
  'product_name', 'product_name_fr', 'generic_name_fr', 'brands', 'image_front_small_url', 'image_front_url',
  'nutriments', 'nutriscore_grade', 'nova_group', 'additives_tags', 'nutrient_levels', 'labels_tags',
  'serving_size', 'serving_quantity', 'quantity', 'product_quantity_unit',
  'allergens_tags', 'traces_tags', 'ingredients_text_fr', 'ingredients_text', 'lang', 'ingredients_analysis_tags',
].join(',');

const cache = new Map<string, Produit | null>();

export class ErreurProduit extends Error {}

/** Renvoie le produit, null s'il est inconnu, ou lève ErreurProduit si le réseau ne répond pas. */
export async function chercherProduit(code: string): Promise<Produit | null> {
  if (cache.has(code)) return cache.get(code) ?? null;
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), 12000);
  try {
    const rep = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?lc=fr&fields=${CHAMPS}`, {
      // Dans Safari, un en-tête ajouté à la main peut faire bloquer la demande : on n'en met pas.
      headers: Platform.OS === 'web' ? undefined : { 'User-Agent': 'AppliMinceur/1.0 (appli perso)' },
      signal: controle.signal,
    });
    if (rep.status === 404) {
      cache.set(code, null);
      return null;
    }
    if (!rep.ok) throw new ErreurProduit('La base Open Food Facts ne répond pas. Réessaie dans un instant.');
    const produit = lireProduit(code, await rep.json());
    cache.set(code, produit);
    return produit;
  } catch (e) {
    if (e instanceof ErreurProduit) throw e;
    throw new ErreurProduit('Pas de connexion internet (ou trop lente). Vérifie ton réseau et réessaie.');
  } finally {
    clearTimeout(minuteur);
  }
}
