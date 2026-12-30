#!/usr/bin/env bash
set -u
P=com.appliminceur.app; [ "$1" = 1 ] && P=$P.essai
adb install -r android/app/build/outputs/apk/release/app-release.apk
bash qa/android/demarrages.sh $P 5 normal /tmp/chauffe
if [ "$2" = normal ]; then
  bash qa/android/demarrages.sh $P 30 coupe sortie-mesure
else
  bash qa/android/demarrages.sh $P 100 force sortie-mesure
fi
exit 0
