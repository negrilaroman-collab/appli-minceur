#!/usr/bin/env bash
# Joue les parcours Maestro sur l'émulateur déjà démarré, puis range captures + journaux dans qa-sortie/.
set -u
SORTIE="$PWD/qa-sortie"
mkdir -p "$SORTIE"
APK="$1"

adb install -r "$APK"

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
