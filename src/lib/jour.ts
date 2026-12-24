// Partagé entre l'appli et le widget Android (qui n'a pas accès au store).
/** Où les données de l'appli sont rangées sur le téléphone. */
export const CLE_DONNEES = 'appli-minceur/v1';

/** Date du téléphone, YYYY-MM-DD. */
export function dateLocale(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
