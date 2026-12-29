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

## Localhost vs. compartir por internet

| Modo | Dónde funciona el enlace | Persistencia |
|---|---|---|
| **Demo local (actual)** | Solo en este navegador (`localStorage`) | Local en el equipo |
| **Supabase (build Netlify)** | Entre teléfonos distintos por internet | PostgreSQL + fotos en Storage privado + función privada |

> **Importante:** no uses `localhost` ni el modo demo local para enviar una invitación real por WhatsApp a otro teléfono. Para eso necesitas desplegar la app en HTTPS (por ejemplo Netlify, Vercel o Cloudflare Pages) y configurar el servidor con [supabase/cloud.sql](supabase/cloud.sql) y [supabase/storage.sql](supabase/storage.sql).

## Referencias visuales

Las carpetas de `referencias/` (`cine/`, `parques/`, `girasoles/`, `inspiracion/`, `fotografias/`) estaban vacías al construir esta versión, por lo que LUMA incluye **composiciones abstractas originales en SVG/CSS** reemplazables en segundos desde **Panel → Editar → Fotos**.

## Cine y modo remoto

Para probar el catálogo con datos reales configura TMDB_READ_TOKEN en .env y ejecuta npm run studio con Node 22. Abre http://127.0.0.1:4210/panel/crear. Los enlaces siguen siendo locales. Sin credenciales, prueba Fotos → Generar experiencia.

La [guía de Netlify](DEPLOYMENT-NETLIFY.md) documenta la función privada y supabase/cloud.sql. El SQL anterior se conserva como referencia.

## Checklist antes de compartir una invitación real

- [ ] Completar **Hora**, **Cine/Lugar**, **Dirección** y **Enlace del mapa** de **DOOM**.
- [ ] Subir el **póster oficial** o fotografía deseada y ajustar el encuadre focal.
- [ ] Probar la experiencia completa en móvil (Escena 1 → 5 → Confirmación).
- [ ] Confirmar que la persistencia remota (Supabase) esté conectada si la verá otra persona desde su teléfono.
- [ ] Verificar descarga `.ics` y enlace de Google Calendar.
- [ ] Confirmar que la previsualización de WhatsApp sea genérica y no revele datos privados.
- [ ] Enviar el enlace generado desde **Panel → Invitaciones → WhatsApp**.
