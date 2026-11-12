import { Alert, Platform } from 'react-native';

if (Platform.OS === 'web') {
  let Swal;
  try {
    Swal = require('sweetalert2');
    require('sweetalert2/dist/sweetalert2.min.css');
  } catch (e) {
    console.warn('SweetAlert2 no está instalado, usando window.alert por defecto.');
  }

  Alert.alert = (title, message, buttons) => {
    if (!Swal) {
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
      return;
    }

    const hasCancel = buttons && buttons.length > 1;
    const cancelButton = buttons?.find((b) => b.style === 'cancel') || buttons?.[0];
    const confirmButton = [...(buttons || [])].reverse().find((b) => b !== cancelButton) || buttons?.[buttons.length - 1];

       let icon = 'info';
    const lowerTitle = String(title).toLowerCase();
    const lowerMessage = String(message).toLowerCase();
    const fullText = `${lowerTitle} ${lowerMessage}`;

    if (fullText.includes('eliminar') || fullText.includes('cancelar') || fullText.includes('error') || fullText.includes('rechazar') || fullText.includes('falló')) {
      icon = 'warning';
    }
    if (fullText.includes('éxito') || fullText.includes('guardado') || fullText.includes('listo') || fullText.includes('registrada') || fullText.includes('enviado') || fullText.includes('actualizado')) {
      icon = 'success';
    }
    if (fullText.includes('confirmar') || fullText.includes('reserva') || fullText.includes('sesión')) {
     
      if (buttons && buttons.length > 1) {
        icon = fullText.includes('reserva') ? 'question' : 'warning';
      }
    }

    Swal.fire({
      title: title || 'Aviso',
      text: message || '',
      icon: icon,
      showCancelButton: hasCancel,
      confirmButtonText: confirmButton?.text || 'Aceptar',
      cancelButtonText: cancelButton?.text || 'Cancelar',
      confirmButtonColor: '#0E7C86', 
      cancelButtonColor: '#D64545', 
      
      heightAuto: false, // Evita que SweetAlert modifique el alto del body y rompa React Native Web
      scrollbarPadding: false, // Evita que mueva la pantalla al abrir
      backdrop: 'rgba(0,0,0,0.5)', // Fuerza el fondo oscuro
      
      customClass: {
        container: 'sweetalert-container-fixed',
        popup: 'sweetalert-popup',
        title: 'sweetalert-title',
        htmlContainer: 'sweetalert-text',
      },
      didOpen: () => {
        const popup = Swal.getPopup();
        if (popup) {
          popup.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
        }
        
        // Aseguramos que el contenedor de fondo cubra absolutamente todo
        const container = document.querySelector('.sweetalert-container-fixed');
        if (container) {
          container.style.position = 'fixed';
          container.style.top = '0';
          container.style.left = '0';
          container.style.width = '100vw';
          container.style.height = '100vh';
          container.style.zIndex = '99999'; // Por encima de la navegación
        }
      }
    }).then((result) => {
      if (result.isConfirmed && confirmButton?.onPress) {
        confirmButton.onPress();
      } else if (result.isDismissed && cancelButton?.onPress) {
        cancelButton.onPress();
      }
    });
  };
}