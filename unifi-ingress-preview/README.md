<p align="center"><img src="icon.png" width="128" alt="UniFi Ingress CFM"></p>

# UniFi Ingress CFM

Acceso a una consola UniFi OS local mediante Home Assistant Ingress. Proxy experimental; no instala UniFi Network ni sustituye el router.

## Configuración

- **router_url**: URL HTTPS de la consola, por ejemplo https://192.168.1.1. Sin usuario, contraseña, ruta ni parámetros.
- **certificate_fingerprint**: huella SHA-256 del certificado que presenta esa consola. Se admiten caracteres hexadecimales con o sin dos puntos.
- **local_username** y **local_password**: cuenta local de UniFi para iniciar sesión automáticamente. Déjalos vacíos para usar el acceso manual.

La URL y la huella son obligatorias; las credenciales locales son opcionales. Obtén la huella desde el visor del certificado del navegador al abrir directamente tu consola, comprobando que se trata de tu equipo. No uses la huella del certificado de Home Assistant.

El puente compara la huella antes de enviar las peticiones. No usa la validación convencional de autoridades certificadoras: confía en el certificado exacto fijado por su SHA-256. Si el certificado cambia, hay que verificar el nuevo y actualizar la huella.

## Acceso

Abre la interfaz desde el add-on. Con las credenciales opcionales configuradas, el puente inicia sesión al abrir el panel y vuelve a hacerlo cuando caduca la sesión. Evita repetir el acceso durante 30 segundos tras un intento y, si UniFi lo rechaza, espera dos minutos antes de intentarlo de nuevo. Puedes iniciar sesión manualmente mientras tanto. Este comportamiento se ha confirmado en un UCG Ultra con la versión 2026.11.05. Activa Mostrar en el panel lateral si lo deseas. El panel se llama UniFi.

No se publican puertos del host. El puerto interno 8099 acepta al proxy Ingress del Supervisor. El router debe ser accesible por HTTPS desde Home Assistant.

## Funcionamiento y limitaciones

El proxy adapta navegación, peticiones HTTP, WebSocket y determinadas rutas de recursos al prefijo Ingress. Separa las cookies de UniFi mediante nombres y rutas propios y no reenvía las cookies de HA. Si configuras el inicio automático, Home Assistant guarda la contraseña entre las opciones del add-on. El puente la envía solamente al router HTTPS cuyo certificado coincide con la huella configurada; no la entrega al navegador. Quien tenga acceso de administrador a este panel de Home Assistant podrá entrar en UniFi con esa cuenta.

Desactiva los service workers de UniFi y retira CSP de las respuestas proxificadas, conservando X-Frame-Options SAMEORIGIN. Esto cambia las protecciones de la interfaz dentro de Home Assistant: es una solución experimental, no una integración oficial ni una garantía de aislamiento equivalente a un origen separado.

Las asignaciones CSS directas como style.backgroundImage no se adaptan completamente. No se garantiza compatibilidad con todas las funciones de UniFi, aplicaciones distintas de Network, autenticación cloud ni futuras versiones.

## Registro del inicio automático

En la pestaña **Registro** del add-on, busca `[UniFi Ingress] Autologin`. El mensaje de arranque indica si está habilitado. Cuando el add-on intenta iniciar sesión, informa del resultado.

- Si UniFi acepta la petición y devuelve una cookie, el registro confirma esa respuesta. El navegador aún debe guardar la cookie y cargar el panel.
- Si UniFi rechaza la petición o limita los intentos, se muestra el código HTTP. También se distinguen una respuesta sin cookie, un fallo de conexión, una huella diferente y un tiempo de espera agotado.
- Tras un fallo se indica la pausa de dos minutos. Las solicitudes bloqueadas durante la pausa no generan mensajes.

Los resultados consecutivos iguales se registran como máximo una vez cada cinco minutos. Los cambios de resultado se muestran de inmediato. El filtro se guarda en memoria y se reinicia con el add-on. No hay escrituras periódicas ni archivos adicionales. Los mensajes de inicio automático omiten usuarios, contraseñas, cookies, tokens, direcciones y rutas de Ingress.

Si el navegador no envía la solicitud al add-on, no habrá un resultado nuevo. Si el inicio automático falla, la consola del navegador muestra `[UniFi Ingress] Inicio automático rechazado: HTTP ...` sin credenciales. Los errores 401 antes de iniciar sesión pueden ser normales. Para investigar acciones que no responden, revisa Consola en el navegador: el prefijo [UniFi Ingress] identifica el diagnóstico de tareas internas. Oculta contraseñas, tokens y cookies antes de compartir registros.

## Actualización y retirada

Las nuevas versiones del add-on se instalan desde la tienda. Una actualización del router puede requerir una nueva versión del puente. Conserva acceso directo al router para mantenimiento.

Detener o desinstalar este add-on no detiene UniFi ni borra sus datos del router.
