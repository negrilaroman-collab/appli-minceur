export const VERROU_POSSIBLE = false;
export const verrouActif = () => false;
export const definirVerrou = (_actif: boolean): void => {};
export const verifierIdentite = async (_message: string): Promise<'ok' | 'refuse' | 'sans-protection'> => 'ok';
