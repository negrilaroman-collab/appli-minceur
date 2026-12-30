#!/usr/bin/env bash
set -u
P=com.appliminceur.app; [ "$1" = 1 ] && P=$P.essai
adb install -r android/app/build/outputs/apk/release/app-release.apk
bash qa/android/demarrages.sh $P 5 normal /tmp/chauffe
if [ "$2" = normal ]; then
  bash qa/android/demarrages.sh $P 400 normal sortie-mesure
else
  bash qa/android/demarrages.sh $P 60 force sortie-mesure
  bash qa/android/demarrages.sh $P 400 coupe sortie-mesure
fi
exit 0
