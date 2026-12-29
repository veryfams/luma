# LUMA — Invitaciones Interactivas

Aplicación personal mobile-first en **Angular 21** (standalone, Signals, SCSS) para crear invitaciones interactivas, descubrir planes, organizar experiencias y guardar momentos mediante un calendario visual.

Sin publicidad, sin monetización, sin seguimiento comercial y con rutas privadas (`noindex, nofollow, noarchive`).

## Ejecutar en local

```bash
npm install
npm start
```

Abre `http://localhost:4200`.

- `/` — Portada y **Sobre Luma**.
- `/panel` — Panel privado del creador (Inicio, Crear plan, Invitaciones, Calendario, Momentos, Personalización, Configuración).
- `/i/:token` — Experiencia pública interactiva aislada por token privado.

## Cómo se comparte

El sitio publicado no usa contraseñas, claves ni base de datos. El panel guarda los planes en tu navegador y cada enlace lleva la invitación dentro, después de #. La persona invitada lo abre en cualquier teléfono y responde por WhatsApp.

- Marca la respuesta en Invitaciones con Dijo que sí o No puede.
- Si cambias un plan, vuelve a enviar el enlace. Uno ya enviado no se puede revocar.
- El enlace lleva tu foto principal en tamaño reducido. Las imágenes de TMDB se ven completas.
- Exporta un respaldo desde Configuración para no perder los planes si borras los datos del navegador.
- No envíes enlaces creados en `localhost`.

El modo con Supabase sigue en el código, desactivado. Se describe en la [guía de Netlify](DEPLOYMENT-NETLIFY.md).

## Referencias visuales

Las carpetas de `referencias/` (`cine/`, `parques/`, `girasoles/`, `inspiracion/`, `fotografias/`) estaban vacías al construir esta versión, por lo que LUMA incluye **composiciones abstractas originales en SVG/CSS** reemplazables en segundos desde **Panel → Editar → Fotos**.

## Cine y modo remoto

Para probar el catálogo con datos reales configura TMDB_READ_TOKEN en .env y ejecuta npm run studio con Node 22. Abre http://127.0.0.1:4210/panel/crear. Los enlaces siguen siendo locales. Sin credenciales, prueba Fotos → Generar experiencia.

La [guía de Netlify](DEPLOYMENT-NETLIFY.md) documenta la función privada y supabase/luma.sql. El SQL anterior se conserva como referencia.

## Checklist antes de compartir una invitación real

- [ ] Completar **Hora**, **Cine/Lugar**, **Dirección** y **Enlace del mapa** de **DOOM**.
- [ ] Subir el **póster oficial** o fotografía deseada y ajustar el encuadre focal.
- [ ] Probar la experiencia completa en móvil (Escena 1 → 5 → Confirmación).
- [ ] Verificar descarga `.ics` y enlace de Google Calendar.
- [ ] Confirmar que la previsualización de WhatsApp sea genérica y no revele datos privados.
- [ ] Enviar el enlace generado desde **Panel → Invitaciones → WhatsApp**.
