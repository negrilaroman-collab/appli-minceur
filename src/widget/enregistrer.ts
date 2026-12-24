import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { Platform } from 'react-native';

import { tacheWidget } from './tache';

if (Platform.OS === 'android') registerWidgetTaskHandler(tacheWidget);
