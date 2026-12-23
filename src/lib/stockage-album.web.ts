// Version iPhone (web) : les images sont dans l'album lui-même (texte). Elles vont dans IndexedDB,
// car le stockage des repas et pesées (localStorage) est limité à ~5 Mo : des photos le rempliraient
// et plus rien ne s'enregistrerait.
const BASE = 'appli-minceur';
const TABLE = 'album';

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const d = indexedDB.open(BASE, 1);
    d.onupgradeneeded = () => d.result.createObjectStore(TABLE);
    d.onsuccess = () => ok(d.result);
    d.onerror = () => ko(d.error);
  });
}

async function executer<T>(mode: IDBTransactionMode, f: (t: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const base = await ouvrir();
  try {
    return await new Promise<T>((ok, ko) => {
      const tr = base.transaction(TABLE, mode);
      const r = f(tr.objectStore(TABLE));
      tr.oncomplete = () => ok(r.result);
      tr.onerror = () => ko(tr.error);
      tr.onabort = () => ko(tr.error);
    });
  } finally {
    base.close();
  }
}

export const stockageAlbum = {
  getItem: async (cle: string): Promise<string | null> => (await executer<string | undefined>('readonly', (t) => t.get(cle))) ?? null,
  setItem: async (cle: string, valeur: string): Promise<void> => {
    await executer('readwrite', (t) => t.put(valeur, cle));
  },
};
