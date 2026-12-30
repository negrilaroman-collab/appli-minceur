#!/usr/bin/env bash
# Démarre l'appli à froid N fois sur l'émulateur et compte les fermetures.
# Usage : demarrages.sh <paquet> <nombre> <normal|force|coupe> <dossier de sortie>
#   normal : réglage d'Android (contrôle mémoire GWP-ASan actif sur environ 1 démarrage sur 128)
#   force  : GWP-ASan actif à chaque démarrage, pour provoquer le plantage à volonté
#   coupe  : GWP-ASan coupé, comme dans lancer.sh
set -u
PAQUET=$1 N=$2 MODE=$3 SORTIE=$4
mkdir -p "$SORTIE"
adb root >/dev/null 2>&1; adb wait-for-device
SAMPLING=""; ACTIF=true
[ "$MODE" = force ] && SAMPLING=1
[ "$MODE" = coupe ] && ACTIF=false
adb shell "setprop libc.debug.gwp_asan.process_sampling.app_default '$SAMPLING'"
adb shell setprop persist.device_config.memory_safety_native.gwp_asan_recoverable_apps $ACTIF
adb shell settings put global hide_error_dialogs 1
adb logcat -G 16M; adb logcat -b all -c
cat > /tmp/boucle.sh <<'FIN'
i=0
while [ $i -lt $2 ]; do
  i=$((i+1))
  am force-stop $1
  am start -n $1/.MainActivity >/dev/null 2>&1
  sleep 0.6
  p=$(pidof $1); g=0
  [ -n "$p" ] && g=$(grep -c GWP-ASan /proc/${p%% *}/maps 2>/dev/null)
  sleep 2.4
  q=$(pidof $1)
  etat=ok; [ -n "$p" ] && [ "$p" = "$q" ] || etat=FERMEE
  echo "$i pid=$p gwp=${g:-0} $etat"
done
FIN
adb push /tmp/boucle.sh /data/local/tmp/boucle.sh >/dev/null
adb shell sh /data/local/tmp/boucle.sh "$PAQUET" "$N" < /dev/null > "$SORTIE/$MODE.txt"
adb logcat -b crash -d > "$SORTIE/$MODE-plantages.txt"
ACTIFS=$(grep -vc 'gwp=0 ' "$SORTIE/$MODE.txt")
echo "$PAQUET $MODE : $(wc -l < "$SORTIE/$MODE.txt") démarrages, $(grep -c FERMEE "$SORTIE/$MODE.txt") fermetures, $ACTIFS avec GWP-ASan actif, $(grep -c 'Fatal signal' "$SORTIE/$MODE-plantages.txt") plantages natifs, $(grep -c '#00.*android_unsafe_frame_pointer_chase' "$SORTIE/$MODE-plantages.txt") dans la remontée de pile" | tee -a "$SORTIE/resume.txt"
