#!/usr/bin/env bash
# Démarre l'appli à froid N fois sur l'émulateur et compte les fermetures.
# Usage : demarrages.sh <paquet> <nombre> <normal|force|coupe> <dossier de sortie>
#   normal : réglage d'Android (contrôle mémoire GWP-ASan actif sur environ 1 démarrage sur 128)
#   force  : GWP-ASan actif à chaque démarrage, pour provoquer le plantage à volonté (~3 fois sur 4)
# Laisse adb en root et le réglage en place : à lancer sur un émulateur jetable.
#   coupe  : GWP-ASan coupé, comme dans lancer.sh
set -u
PAQUET=$1 N=$2 MODE=$3 SORTIE=$4
mkdir -p "$SORTIE"
adb root >/dev/null 2>&1; adb wait-for-device
SAMPLING=""; ACTIF=true
[ "$MODE" = force ] && SAMPLING=1
[ "$MODE" = coupe ] && ACTIF=false
# Au nom de l'appli : Android 14 ne lit « app_default » que pour les applis en gwpAsanMode="always".
adb shell "setprop libc.debug.gwp_asan.process_sampling.$PAQUET '$SAMPLING'"
adb shell "rm -f /data/tombstones/*"
adb shell setprop persist.device_config.memory_safety_native.gwp_asan_recoverable_apps $ACTIF
adb shell settings put global hide_error_dialogs 1
adb logcat -G 16M; adb logcat -b all -c
cat > /tmp/boucle.sh <<'FIN'
i=0
while [ $i -lt $2 ]; do
  i=$((i+1))
  am force-stop $1
  am start -n $1/.MainActivity >/dev/null 2>&1
  p=""; essais=0; g=0
  while [ -z "$p" ] && [ $essais -lt 50 ]; do sleep 0.1; p=$(pidof $1); essais=$((essais+1)); done
  sleep 0.4
  [ -n "$p" ] && g=$(grep -c GWP-ASan /proc/${p%% *}/maps 2>/dev/null)
  sleep 2.5
  q=$(pidof $1)
  etat=ok; [ -n "$p" ] && [ "$p" = "$q" ] || etat=FERMEE
  echo "$i pid=$p fin=$q gwp=${g:-0} $etat"
done
FIN
adb push /tmp/boucle.sh /data/local/tmp/boucle.sh >/dev/null
adb shell sh /data/local/tmp/boucle.sh "$PAQUET" "$N" < /dev/null > "$SORTIE/$MODE.txt"
adb logcat -b crash -d > "$SORTIE/$MODE-plantages.txt"
adb shell 'for t in $(ls /data/tombstones/* | grep -v pb | head -3); do cat $t; done' > "$SORTIE/$MODE-tombstones.txt" 2>/dev/null
ACTIFS=$(grep -vc 'gwp=0 ' "$SORTIE/$MODE.txt")
echo "$PAQUET $MODE : $(wc -l < "$SORTIE/$MODE.txt") démarrages, $(grep -c FERMEE "$SORTIE/$MODE.txt") fermetures, $ACTIFS avec GWP-ASan actif, $(grep -c 'Fatal signal' "$SORTIE/$MODE-plantages.txt") plantages natifs, $(grep -c '#00.*android_unsafe_frame_pointer_chase' "$SORTIE/$MODE-plantages.txt") dans la remontée de pile" | tee -a "$SORTIE/resume.txt"
