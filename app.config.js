// Complète app.json au moment du build.
// ANDROID_VERSION_CODE : numéro de version, rempli par la CI (numéro du build GitHub).
// L'appli le compare à version.json publié avec l'APK pour proposer les mises à jour.
//
// Mises à jour à distance (EAS Update) : activées dès que app.json contient
// extra.eas.projectId (l'identifiant du projet sur expo.dev). Le « runtime » est une
// empreinte du code natif : une mise à jour n'arrive que sur les APK qui ont le même
// code natif, donc jamais de plantage si un module natif a été ajouté entre-temps.
//
// APPLI_WEB : rempli seulement par scripts/construire-web.mjs (version iPhone). Ces réglages sont ici et
// pas dans app.json, car app.json entre dans l'empreinte du code natif : y toucher obligerait
// tous les amis sur Android à réinstaller l'APK.
module.exports = ({ config }) => {
  if (process.env.APPLI_WEB) {
    return {
      ...config,
      version: `web ${process.env.APPLI_WEB}`,
      android: { ...config.android, versionCode: undefined },
      web: { ...config.web, output: 'single' },
      experiments: { ...config.experiments, baseUrl: '/appli-minceur/app' },
    };
  }
  const versionCode = Number(process.env.ANDROID_VERSION_CODE) || config.android?.versionCode || 1;
  const projectId = config.extra?.eas?.projectId;
  const majADistance = projectId
    ? {
        runtimeVersion: { policy: 'fingerprint' },
        updates: {
          url: `https://u.expo.dev/${projectId}`,
          // Vérifie au lancement, sans faire attendre l'écran d'accueil.
          checkAutomatically: 'ON_LOAD',
          fallbackToCacheTimeout: 0,
          // CANAL_MAJ=qa pour l'APK de test (canal sans mise à jour : il garde le code de la branche).
          requestHeaders: { 'expo-channel-name': process.env.CANAL_MAJ || 'production' },
        },
      }
    : { updates: { enabled: false } };
  return {
    ...config,
    ...majADistance,
    version: `1.0.${versionCode}`,
    android: { ...config.android, versionCode },
  };
};
