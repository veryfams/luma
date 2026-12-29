# LUMA en Netlify

> **Modo actual: sin Supabase.** El sitio funciona sin claves ni activación, como explica el README. Solo la búsqueda de películas usa una variable opcional, TMDB_READ_TOKEN. Lo que sigue sobre acceso, Supabase y fotografías privadas describe el modo con nube, desactivado. Para volver a él, añade `node netlify/activate.mjs` después de `npm run build` en netlify.toml.

Estado local · Sin publicación ni migración externa. Un creador, varias invitaciones y acceso por enlace privado.

## Arquitectura y límites

Angular 21.2, componentes standalone, Signals, SCSS y rutas diferidas. SPA sin SSR. El proyecto previo guardaba el estado v1 en localStorage y contenía un esquema de Supabase sin adaptador remoto. No encontré servidor Express, Firebase, SQLite, autenticación remota, Storage operativo en ese momento, IA ni modelos de ML.

La función netlify/functions/luma.mjs usa Node 22 y fetch. El panel se abre en dispositivos autorizados con un enlace privado de un solo uso. No hay contraseña. La sesión viaja en una cookie HttpOnly, Secure y SameSite=Strict, el servidor la comprueba en cada operación y se puede revocar. En Supabase solo se guardan huellas SHA-256 de enlaces y sesiones. El secreto de base de datos permanece en el servidor. No se usa Supabase Auth, ni se crean cuentas. El invitado solo puede abrir o responder al plan de su token aleatorio activo. Quien reciba el enlace podrá usarlo. Revócalo o regenera el token si se divulga. Evita compartir registros y respaldos. Las etiquetas sociales son genéricas y la política de referencia evita transmitir la ruta a proveedores externos.

La tabla luma_state mantiene una instantánea JSONB con revisión para evitar escrituras perdidas. Las fotos propias viven en el bucket privado luma-photos de Supabase Storage y el JSON solo guarda su referencia y metadatos. El tope de 3 500 000 bytes del documento mide textos y referencias, no fotografías. Por cada operación se lee o actualiza el conjunto, lo que consume transferencia. Límite de 100 respuestas por invitación. Para crecer mucho más, pasar los planes a filas individuales. Ante conflicto o fallo, el aviso superior prevalece sobre los avisos de acción local. Exporta el trabajo, recarga y concilia cambios antes de guardar. No importes un respaldo antiguo encima de respuestas recientes.

## Acceso al panel

Ejecuta npm run activar en esta carpeta. Comprueba la conexión real entre Netlify y Supabase, copia el SQL y abre el SQL Editor. Pega, pulsa Run y vuelve a la terminal: abre el panel en la computadora o copia el enlace para el celular. El enlace sirve una vez y vence en 30 minutos. Desde entonces /panel se abre directamente. No pide contraseñas ni claves: basta tu acceso a Supabase. Se puede repetir sin perder datos.

- Otro dispositivo: Configuración, Autorizar otro dispositivo. El enlace dura 15 minutos y sirve una vez.
- Revocar: en la misma sección, uno a uno o todos los demás. Revocar los demás anula también los enlaces pendientes.
- La autorización se renueva con el uso y caduca tras 180 días sin abrir el panel.
- Si pierdes todos los dispositivos, ejecuta de nuevo npm run activar y después usa Revocar los demás. Sin tu computadora, pega supabase/luma.sql en el SQL Editor: el resultado es un enlace.
- El enlace de activación va después de #, así que no llega a los registros de Netlify. No lo compartas: quien lo abra primero obtiene el acceso. LUMA_OWNER_TOKEN ya no se usa y se puede borrar de Netlify.
- Si cambia el dominio del sitio, actualízalo en la última consulta de supabase/luma.sql.

## Si el panel no conecta

La pantalla indica la causa (clave rechazada, permisos, tablas, dirección o proyecto sin conexión) y los registros de la función en Netlify guardan el mismo motivo, sin claves. Las variables nuevas solo se aplican en un despliegue posterior. En Deploys, comprueba que Published señale el despliegue más reciente: publicar a mano uno anterior deja el sitio en esa versión.

## Fotografías privadas

- El navegador reduce cada foto a 1600 px como máximo, la recodifica y descarta metadatos como la ubicación. La función valida la sesión del creador, formato real y tope de 2 MB, y la sube con la clave secreta. La ruta es photos/ más la huella SHA-256 del contenido, así que repetir una subida no duplica archivos.
- El servidor firma las URLs al abrir. Duran 8 horas en el panel y 1 hora para el invitado, o menos si el enlace vence antes. El invitado solo recibe las fotos de su plan. Revocar el enlace impide obtener URLs nuevas, pero una URL ya entregada funciona hasta que vence.
- El servidor rechaza cualquier documento con imágenes Base64.
- Las invitaciones anteriores con Base64 siguen abriendo. Al guardar, sus fotos pasan a Storage sin recomprimirse si el bucket las admite. También puedes hacerlo desde Configuración con Mover fotografías, que descarga antes un respaldo. Si una subida falla no se guarda el documento y se puede reintentar.
- El respaldo JSON incluye las fotos, de modo que sirve para restaurar en otro proyecto. Es un archivo privado.
- Quitar una foto o borrar una invitación no borra el archivo del bucket. Se conserva para poder recuperar respaldos. La limpieza es manual desde Supabase.
- En la demo local las fotos continúan en localStorage, con el límite de ese navegador.

## Probar antes de publicar

1. Usa Node 22.20 o compatible, ejecuta npm ci y npm start para la demo manual. No se sincroniza automáticamente.
2. Para usar el catálogo local, copia .env.example a .env, configura solo el token de lectura de TMDB y ejecuta npm run studio. Abre http://127.0.0.1:4210/panel/crear. Es otro origen de almacenamiento. El servidor de desarrollo solo sirve el build y el catálogo, sin operaciones remotas de invitaciones.
3. Ejecuta npm test -- --watch=false, npm run test:cloud y npm run build. La prueba opcional node tests/mobile.cjs requiere Edge y playwright-core 1.57 resoluble en Node. Usa servidores simulados y el build local anterior a activate.mjs. npm run audit:secrets busca credenciales en fuentes y publicación sin mostrar valores.
4. Para conservar planes previos exporta desde Configuración en el origen original. Revisa el respaldo, quita claves locales o antiguas y guárdalo de forma privada. Los ejemplos iniciales no contienen horarios ni entradas compradas.

## Preparar servicios y publicar cuando se autorice

1. Crea un proyecto Supabase dedicado. Ejecuta supabase/luma.sql como se explica en Acceso al panel. Ese SQL también respalda el documento en luma_state_backup y crea el bucket privado, que debe figurar como privado en Storage. Para volver atrás existe supabase/storage-rollback.sql. Lee su cabecera antes de usarlo. Verifica la Data API para public, RLS activa y ausencia de acceso de anon y authenticated. La función requiere permisos para leer, insertar y actualizar con service_role. No es necesario ejecutar el esquema anterior supabase/schema.sql. No importa filas anteriores de ese esquema.
2. En Netlify configura las siguientes variables en el entorno de ejecución de Functions, solo para producción. Si tu plan no permite restringir ámbitos, evita compilaciones de ramas no confiables. No incluyas secretos en Git, Angular ni netlify.toml.

| Variable | Valor |
|---|---|
| SUPABASE_URL | URL HTTPS del proyecto, https://….supabase.co |
| SUPABASE_SECRET_KEY | Clave secreta sb_secret_ de un proyecto dedicado. También admite la antigua service_role. Nunca una clave pública |
| TMDB_READ_TOKEN | API Read Access Token, sin el prefijo Bearer. Opcional para planes manuales |
| PLACE_SEARCH_URL | Opcional. Endpoint HTTPS propio de búsqueda compatible con Nominatim jsonv2, con autocompletado permitido. Déjalo vacío por defecto |

3. Esta carpeta carecía de .git. Cuando decidas publicar, usa un repositorio privado revisado y excluye .env, respaldos, referencias personales, .sdd y archivos locales. Importa el repositorio en Netlify desde la raíz con netlify.toml. También puedes usar Netlify CLI desde la raíz, enlazar el sitio con netlify link y ejecutar netlify deploy --build --prod cuando hayas autorizado publicar.
4. Para el modo con nube, el comando es npm run build && node netlify/activate.mjs && node tools/audit.mjs, publicación dist/luma/browser y funciones netlify/functions. El segundo paso activa el modo remoto sin incrustar claves. El tercero detiene el despliegue si aparece un secreto o un archivo ajeno a la aplicación. Subir solo la carpeta estática dejaría el servidor ausente. Las reescrituras 200 se limitan a /panel, /panel/* e /i/:token. No añadir una regla global sobre /.netlify/functions/luma.
5. Abre el dominio HTTPS de Netlify o el dominio personalizado con TLS activo. Ejecuta npm run activar para autorizar tu primer dispositivo. El primer acceso inicializa los ejemplos. Si procede, importa el respaldo antes de crear planes nuevos. Verifica que no figure Demo local y espera a que termine la sincronización.
6. Crea un plan de cine, busca Avengers Doom, confirma título original y estreno, elige imágenes permitidas y revisa el diseño. Completa fecha, hora, cine, dirección y mensaje. Guarda y confirma el enlace desde Invitaciones. En otro teléfono prueba la URL directa y la recarga, responde y vuelve a entrar al panel para verificar Inicio y Calendario. Comprueba que un token cambiado, vencido, pausado o revocado no abre el plan. Comprueba la tarjeta genérica antes de enviar por WhatsApp.

## Proveedores, costos y pruebas pendientes

- [TMDB](https://developer.themoviedb.org/docs/faq) permite uso no comercial con atribución. Revisa sus términos y el logo en Sobre Luma antes de publicar. La disponibilidad de un recurso no acredita permiso para cualquier reutilización. Usa fotos propias si hay dudas. Se guardan referencias y metadatos del plan, sin copiar el catálogo. La caché de búsqueda dura dos minutos y admite 20 consultas por componente. [Búsqueda y detalles](https://developer.themoviedb.org/docs/search-and-query-for-details), [imágenes](https://developer.themoviedb.org/docs/image-basics) y [límites](https://developer.themoviedb.org/docs/rate-limiting). Un 429 requiere esperar. La ficha [Avengers: Doomsday](https://www.themoviedb.org/movie/1003596-avengers-doomsday) se consultó en la web. Falta probar la API real, localización, atribución, disponibilidad, CORS y otra película.
- El buscador de lugares queda desactivado sin endpoint. No uses el [Nominatim público](https://operations.osmfoundation.org/policies/nominatim/) para autocompletar. El servicio privado recibe el texto tecleado. Google Places, Unsplash, Pexels y Commons no están activados. Falta la recuperación automática de fotos verificadas de lugares. Se pueden usar fotos propias.
- [Angular en Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/angular/) y [reescrituras](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/). El [plan Free](https://www.netlify.com/pricing/) por créditos muestra un límite de 300 créditos mensuales. Despliegues, peticiones, cómputo y tráfico consumen créditos. [Funciones síncronas](https://docs.netlify.com/build/functions/configuration/) con límite de 6 MB de solicitud y respuesta en modo normal. Revisa cuotas vigentes de la cuenta antes de publicar.
- [Supabase Free](https://supabase.com/pricing) indica 500 MB de base de datos. Verifica transferencia, pausas por inactividad y copias de seguridad. [Claves de Supabase](https://supabase.com/docs/guides/api/api-keys). No se contrató ningún servicio. Un dominio propio y ampliar cuotas pueden tener costo.
- Falta validar en infraestructura real el SQL, Storage y sus URLs firmadas, autorización, conflictos, límites, redirecciones, HTTPS, dos dispositivos físicos, exportación de calendario y vista previa de WhatsApp. Los dobles de prueba no validan esos servicios.
