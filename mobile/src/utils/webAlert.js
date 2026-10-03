// En la versión web, Alert.alert de React Native no muestra nada.
// Este parche usa window.alert / window.confirm para que confirmaciones (reservar, eliminar) funcionen.
import { Alert, Platform } from 'react-native';

if (Platform.OS === 'web') {
  Alert.alert = (title, message, buttons) => {
    const text = [title, message].filter(Boolean).join('\n\n');
    if (!buttons || buttons.length <= 1) {
      window.alert(text);
      buttons?.[0]?.onPress?.();
      return;
    }
    const cancel = buttons.find((b) => b.style === 'cancel') || buttons[0];
    const action = [...buttons].reverse().find((b) => b !== cancel) || buttons[buttons.length - 1];
    if (window.confirm(text)) action?.onPress?.();
    else cancel?.onPress?.();
  };
}
