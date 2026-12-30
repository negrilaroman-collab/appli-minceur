#!/usr/bin/env bash
# Joue les parcours Maestro sur l'émulateur déjà démarré, puis range captures + journaux dans qa-sortie/.
set -u
SORTIE="$PWD/qa-sortie"
mkdir -p "$SORTIE"
APK="$1"

adb install -r "$APK"

# Contrôle mémoire GWP-ASan d'Android 14 (actif sur ~1 démarrage sur 128) : coupé, car il ferme l'appli au démarrage
# sur l'émulateur. Le code système x86_64 garde dans rbp l'adresse de ses compteurs, puis la prend pour une adresse de
# pile. Sur la pile normale un garde-fou l'arrête ; sur la pile à part où Hermes exécute le JavaScript, non.
# Ce n'est pas facebook/hermes#2225 : sa correction est déjà dans notre Hermes. Les téléphones sont en arm64, où ce
# registre (x29) reste réservé à la pile : pas concernés d'après le code, pas mesuré sur un vrai téléphone.
# Même effet que android:gwpAsanMode="never", sans toucher à l'APK. Pour mesurer : qa/android/demarrages.sh.
adb root >/dev/null 2>&1; adb wait-for-device
adb shell setprop persist.device_config.memory_safety_native.gwp_asan_recoverable_apps false
echo "GWP-ASan (applis) : $(adb shell getprop persist.device_config.memory_safety_native.gwp_asan_recoverable_apps)" | tee "$SORTIE/gwp-asan.txt"
# Retour au compte normal : en root, adb ne peut plus prêter une photo à l'appli (parcours partage-photo).
adb unroot >/dev/null 2>&1; adb wait-for-device

# Fichier de sauvegarde d'exemple dans « Téléchargements » pour le test de restauration.
node qa/sauvegarde-exemple.ts /tmp/appli-minceur-sauvegarde-test.json
adb push /tmp/appli-minceur-sauvegarde-test.json /sdcard/Download/appli-minceur-sauvegarde-test.json
adb shell content call --uri content://media --method scan_volume --arg external_primary >/dev/null 2>&1 || true
adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/appli-minceur-sauvegarde-test.json >/dev/null 2>&1 || true

# Fenêtre système « Pixel Launcher isn't responding » : l'émulateur (lent, sans carte graphique) la montre
# parfois. Elle passe devant l'appli et fait échouer tous les parcours. On masque ces fenêtres d'erreur,
# et un gardien relance le lanceur s'il ne répond plus pendant les tests.
adb shell settings put global hide_error_dialogs 1 >/dev/null 2>&1 || true
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
(
  while true; do
    if adb shell dumpsys window 2>/dev/null | grep -qE "Application Not Responding|isn't responding"; then
      echo "[gardien] fenêtre « ne répond pas » fermée" >> "$SORTIE/gardien.log"
      adb shell am force-stop com.google.android.apps.nexuslauncher >/dev/null 2>&1 || true
      adb shell input keyevent KEYCODE_BACK >/dev/null 2>&1 || true
    fi
    sleep 5
  done
) &
GARDIEN=$!

adb logcat -c
EXCLURE=()
if [ -z "${GEMINI_API_KEY:-}" ]; then EXCLURE=(--exclude-tags ia); fi

cd "$SORTIE"
maestro test "${EXCLURE[@]}" -e GEMINI_API_KEY="${GEMINI_API_KEY:-}" \
  --format junit --output "$SORTIE/resultats.xml" --test-output-dir "$SORTIE/maestro" \
  "$OLDPWD/qa/android" 2>&1 | tee "$SORTIE/maestro.log"
RESULTAT=${PIPESTATUS[0]}
cd "$OLDPWD"

# Fonctions liées au téléphone : partage reçu, widgets, PDF, Health Connect, verrou. Elles ont besoin de commandes
# adb entre les parcours, donc chacune est jouée à part (résultats dans telephone-<nom>.xml).
PAQUET=com.appliminceur.app
jouer() {
  (cd "$SORTIE" && maestro test --format junit --output "$SORTIE/telephone-$1.xml" --test-output-dir "$SORTIE/maestro/$1" \
    "$OLDPWD/qa/android/telephone/$1.yaml" 2>&1 | tee -a "$SORTIE/maestro.log")
}
adb push assets/images/icon.png /sdcard/Pictures/plat-test.png >/dev/null
adb shell content call --uri content://media --method scan_volume --arg external_primary >/dev/null 2>&1 || true
IMAGE=$(adb shell content query --uri content://media/external/images/media --projection _id:_display_name | grep plat-test | sed -E 's/.*_id=([0-9]+).*/\1/' | head -1)
echo "Image partagée : $IMAGE" | tee -a "$SORTIE/maestro.log"
# « -d » : adb ne donne le droit de lire l'image que pour cette adresse (une vraie appli le donne aussi pour EXTRA_STREAM).
# Appli fermée, puis appli déjà ouverte : ce ne sont pas les mêmes chemins dans le code.
adb shell am force-stop $PAQUET
adb shell am start -a android.intent.action.SEND -d "content://media/external/images/media/$IMAGE" -t image/png --eu android.intent.extra.STREAM "content://media/external/images/media/$IMAGE" --grant-read-uri-permission -n $PAQUET/.MainActivity
jouer partage-photo
adb shell "am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'Deux crepes au sucre' -n $PAQUET/.MainActivity"
jouer partage-texte
jouer widgets
jouer pdf
jouer sante
adb shell locksettings set-pin 1234
jouer verrou
adb shell locksettings clear --old 1234
kill "$GARDIEN" 2>/dev/null || true

# Erreurs de l'appli (plantages JS ou natifs) pendant les tests.
adb logcat -d -v time ReactNativeJS:V AndroidRuntime:E '*:F' '*:S' > "$SORTIE/journal-appli.txt" || true
# Toutes les captures, où que Maestro les ait rangées.
mkdir -p "$SORTIE/captures"
# (sauf les captures d'échec du parcours de la clé Gemini : la clé pourrait y être visible)
find "$SORTIE" -name '*.png' -not -path "$SORTIE/captures/*" -not -name '*06-cle-gemini*' -exec cp {} "$SORTIE/captures/" \;
find "$SORTIE/maestro" -name '*.png' -path '*06-cle-gemini*' -delete 2>/dev/null || true
echo "Résultat Maestro : $RESULTAT" | tee -a "$SORTIE/maestro.log"
exit 0
