// Onglet « Aliments » : composer son assiette avec des aliments courants, sans IA ni internet.
import { LigneIngredient } from '@/components/ligne-ingredient';
import { RechercheAliments } from '@/components/recherche-aliments';
import { Bouton, Carte, Texte } from '@/components/ui';
import { totalAssiette, type Ingredient } from '@/lib/aliments';
import type { RepasFavori } from '@/lib/repas-rapides';

export function Assiette({
  assiette,
  onChange,
  dejaNotes,
  onRefaire,
  onValider,
}: {
  assiette: Ingredient[];
  onChange: (a: Ingredient[]) => void;
  dejaNotes: RepasFavori[];
  onRefaire: (r: RepasFavori) => void;
  onValider: (r: RepasFavori) => void;
}) {
  const total = totalAssiette(assiette);
  const maj = (i: number, ingredient: Ingredient) => onChange(assiette.map((x, j) => (j === i ? ingredient : x)));

  return (
    <Carte>
      <Texte type="gras">Compose ton assiette</Texte>
      <Texte type="petit">Aliments courants, sans IA ni internet. Les kcal sont des moyennes.</Texte>
      {assiette.map((x, i) => (
        <LigneIngredient key={x.aliment.nom} ingredient={x} onChange={(n) => maj(i, n)} onRetirer={() => onChange(assiette.filter((_, j) => j !== i))} />
      ))}
      {assiette.length > 0 && (
        <>
          <Texte type="petit" style={{ textAlign: 'center' }}>
            P {total.proteinesG} g · G {total.glucidesG} g · L {total.lipidesG} g
          </Texte>
          <Bouton
            titre={`Ajouter ${total.kcal} kcal`}
            desactive={total.kcal === 0}
            onPress={() => {
              onValider(totalAssiette(assiette.filter((x) => x.grammes > 0)));
              onChange([]);
            }}
          />
        </>
      )}
      <RechercheAliments
        dejaNotes={dejaNotes}
        onRefaire={onRefaire}
        onChoisir={(aliment) => {
          // Le même aliment choisi deux fois : on augmente sa quantité.
          const i = assiette.findIndex((x) => x.aliment.nom === aliment.nom);
          if (i >= 0) maj(i, { ...assiette[i], grammes: assiette[i].grammes + aliment.poids });
          else onChange([...assiette, { aliment, grammes: aliment.poids }]);
        }}
      />
    </Carte>
  );
}
