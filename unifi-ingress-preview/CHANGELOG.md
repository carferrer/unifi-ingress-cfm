# Versión 2026.12.21

## Cambios
- Actualiza Magic String de 1.5.1 a 1.5.2, la biblioteca que utiliza el add-on para adaptar los scripts de UniFi a Ingress ([#17](https://github.com/carferrer/unifi-ingress-cfm/pull/17)).
- Añade pruebas automáticas de Ingress con Home Assistant Core 2026.12.3 y una consola UniFi simulada. Cubren la adaptación de scripts, el inicio de sesión automático, el aislamiento de cookies y WebSocket ([#16](https://github.com/carferrer/unifi-ingress-cfm/pull/16)).

**Cambios completos**: https://github.com/carferrer/unifi-ingress-cfm/compare/2026.12.20...2026.12.21

# Versión 2026.12.20

## Cambios
- Actualiza la imagen base a 22.0.0 con Alpine 3.25 para amd64 y aarch64 ([#14](https://github.com/carferrer/unifi-ingress-cfm/pull/14)).
- Actualiza Acorn a 8.19.2 y Magic String a 1.5.1, las bibliotecas que adaptan los scripts de UniFi a Home Assistant Ingress ([#12](https://github.com/carferrer/unifi-ingress-cfm/pull/12) y [#13](https://github.com/carferrer/unifi-ingress-cfm/pull/13)).

**Cambios completos**: https://github.com/carferrer/unifi-ingress-cfm/compare/2026.12.01...2026.12.20

# Versión 2026.12.01

## Cambios
- Actualiza la imagen base de Home Assistant Community Apps de 21.0.11 a 21.1.1 en amd64 y aarch64 ([#10](https://github.com/carferrer/unifi-ingress-cfm/pull/10)).

**Cambios completos**: https://github.com/carferrer/unifi-ingress-cfm/compare/2026.11.05...2026.12.01

# Versión 2026.11.05

## Corrección
- El inicio automático comienza al abrir el panel de UniFi Ingress, incluso cuando UniFi presenta la pantalla de acceso sin devolver un error 401.
- Se evita un bucle de recargas y se muestra un código de estado sin credenciales cuando el inicio automático falla.

**Cambios completos**: https://github.com/carferrer/unifi-ingress-cfm/compare/2026.11.04...2026.11.05

# Versión 2026.11.04

## Cambios
- Inicio automático opcional con una cuenta local de UniFi al caducar la sesión de Ingress.
- Las cookies y el token CSRF se mantienen dentro de la ruta de Ingress; los intentos fallidos se espacian para evitar bloqueos.
- El acceso manual sigue disponible si se dejan vacías las credenciales.

La renovación de sesión se ha probado automáticamente; su funcionamiento con el UCG Ultra se comprobará tras instalar esta versión.

**Cambios completos**: https://github.com/carferrer/unifi-ingress-cfm/compare/2026.11.03...2026.11.04

# Versión 2026.11.03

## What's Changed
* ⬆️ Update ghcr.io/hassio-addons/base Docker tag to v21.0.11 by @renovate[bot] in https://github.com/carferrer/unifi-ingress-cfm/pull/4


**Full Changelog**: https://github.com/carferrer/unifi-ingress-cfm/compare/2026.11.02...2026.11.03

# Versión 2026.11.02

## What's Changed
* ⬆️ Update ubuntu to v26 by @renovate[bot] in https://github.com/carferrer/unifi-ingress-cfm/pull/1

## New Contributors
* @renovate[bot] made their first contribution in https://github.com/carferrer/unifi-ingress-cfm/pull/1

**Full Changelog**: https://github.com/carferrer/unifi-ingress-cfm/compare/2026.11.01...2026.11.02

# Changelog

## 2026.11.01
- Numeración por fecha, release e imágenes amd64/aarch64 en GHCR.
- Home Assistant descarga la imagen precompilada.

## 0.0.3
- Preparación del repositorio instalable desde Home Assistant.
- URL y huella vacías por defecto; sin datos de instalaciones particulares.
- Documentación de configuración, límites y migración desde el ZIP local.

## 0.0.2
- Adaptación de imágenes srcset y determinadas rutas CSS.
- Corrección del cuerpo de peticiones fetch construidas como Request.
- Diagnóstico de errores internos de tareas de Network.
- Selector de iconos y reconexión confirmados por el usuario en UCG Ultra.

## 0.0.1
- Primera prueba del puente Ingress.

