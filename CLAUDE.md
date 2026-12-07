# CLAUDE.md — Cerebro del proyecto (memoria persistente)

> Este archivo se carga automáticamente al inicio de cada sesión de Claude Code.
> Es la **memoria del proyecto**: contexto, decisiones y estado que NO se deben
> volver a preguntar. **Nunca escribas secretos aquí** (tokens, contraseñas,
> claves) — solo dónde viven.
>
> ## ⚠️ La memoria son DOS piezas. Esto es solo la primera.
>
> | | Qué es | Cuándo se lee |
> |---|---|---|
> | **`CLAUDE.md`** (este archivo) | El contexto que hace falta **siempre**: qué es el proyecto, cómo trabaja el usuario, arquitectura, despliegue, reglas duras, **las trampas que ya costaron caro** (§12) y el **índice** de todo lo hecho (§13). | **Entero, en cada sesión.** |
> | **`docs/bitacora/<año>-<mes>.md`** | El **historial completo**: 99 entradas con qué se hizo, por qué, qué se midió y con qué se tropezó. | **Solo cuando hace falta**, buscando. |
>
> **Se partió el 12-oct-2026 y el motivo está medido:** el archivo pesaba
> **303 KB** y el **92 %** era bitácora. Cada sesión arrancaba gastando ~85 000
> tokens en historia que casi nunca se necesitaba ese día, y la ventana de
> contexto se agotaba a media tarea.
>
> **⚠️ LO QUE ESTO EXIGE A CAMBIO, y es la contrapartida honesta: lo que no está
> cargado no se recuerda, hay que BUSCARLO.** Antes de dar algo por nuevo, por
> no hecho o por no decidido — una pantalla, un campo, una regla de negocio, un
> error que suena conocido — **buscar primero**:
>
> ```
> grep -n "<palabra>" docs/bitacora/*.md
> sed -n '<desde>,<hasta>p' docs/bitacora/<mes>.md     # la entrada entera
> ```
>
> El §13 lista las 99 entradas en una línea cada una, para saber qué existe.
>
> **Al terminar un trabajo importante** se escribe la entrada nueva **arriba del
> archivo del mes**, su renglón **arriba del §13**, y —si de ahí sale una regla
> general— **también en §12**.

## 1. Qué es el proyecto

**Sistema de Transformación y Propósito** para **Iglesia Vive** (Vive Ministerio
Internacional, Neiva–Huila, Colombia). Plataforma de discipulado/consolidación:
registro de personas, Operación 72, Alpha, Casa de Fe, Escuela, mentoría,
eventos, y administración. Documentación de producto en `design/`
(`ESPECIFICACION_PRODUCTO.md`, `ARQUITECTURA_VISUAL.md`, `ROADMAP_DESARROLLO.md`,
`HANDOFF.md`).

## 2. Cómo trabaja el usuario (MUY IMPORTANTE)

- **Habla español.** Responder siempre en español, claro y directo.
- **NO trabaja en local.** Todo es en la nube. Nunca pedirle comandos locales.
  Las acciones manuales que le toquen son siempre en **páginas web** (GitHub,
  Cloudflare, Supabase, HighLevel/Nexus). Dar pasos con clics exactos.
- **⚠️ NO SE ABREN PR, Y FUSIONA CLAUDE. Cambiado por el usuario el 22-oct-2026,
  y sustituye a la regla anterior («el usuario fusiona los PR»).** El flujo es:
  termino el cambio, lo pruebo, **le pregunto si lo despliego**, él autoriza, y
  **yo fusiono a `main`**. Desplegar = fusionar a `main`.
  **No se le pide ni un clic.** Si `main` estuviera protegida y rechazara el
  empuje directo, la salida es abrir el PR y **fusionarlo yo mismo** — nunca
  devolverle el trabajo de fusionar.
  ⚠️ **Preguntar no es opcional**: se pregunta **cada vez**, aunque el cambio sea
  solo de memoria o de texto. Autorizar un cambio no autoriza el siguiente.
- Prefiere soluciones definitivas y paso a paso; se frustra si repito cosas ya
  hechas o si algo queda a medias.
- **MÉTODO MOCKUPS (pedido el 3-sep-2026, afinado el 4-sep):** antes de
  construir **algo nuevo en la interfaz** —una pantalla, una sección, un tablero,
  un formulario nuevo, o un cambio que reorganiza lo que ya hay— mostrarle
  primero un **mockup** para que lo apruebe, y solo después escribir el código.
  Usar el skill `design` (canvas de mockups) para producirlo.
  **Van DIRECTO, sin mockup** (dicho por el usuario, 4-sep: «Directo»):
  - **Ajustes puntuales sobre pantallas que ya existen**: añadir o quitar un
    campo de un formulario, cambiar un texto, un rótulo, un botón, el
    comportamiento de un enlace.
  - Todo lo que no toca interfaz: datos, migraciones, webhooks, reglas de
    negocio en servidor.
  Ante la duda entre «ajuste» y «algo nuevo», es ajuste si cabe en la pantalla
  tal como está hoy y se puede describir en una frase.

## 3. Arquitectura y plataformas

| Pieza | Detalle |
|---|---|
| **Framework** | Next.js 16 (App Router, RSC, Server Actions), React 19, TypeScript, Tailwind 4 |
| **ORM** | Prisma 7 con `@prisma/adapter-pg` (PrismaPg). Cliente en `node_modules/@iglesia/prisma-client` (generado en postinstall). Enums = uniones de literales. |
| **Base de datos** | Supabase Postgres. **project_id = `cxtfftuexqmkktxumkfz`**, región `ca-central-1`. Plan **FREE** (verificado 4-sep-2026 en la barra del
panel; antes este archivo decía «Paid» y era falso — de ahí parte de la lentitud). Conexión por Session pooler. Extensiones: `unaccent`, `pg_trgm` en `public`. |
| **Hosting** | Cloudflare Workers + OpenNext (`@opennextjs/cloudflare`). **account_id = `69e3fbf14345159222eaf8ff45a16bd9`**, worker **`sistema-iglesia-vive`**. Plan **Workers Paid ($5)** (confirmado por el usuario). |
| **Emails** | Resend (best-effort; no-op si faltan `RESEND_API_KEY` / `EMAIL_FROM`). |
| **CRM** | HighLevel (marca blanca **Nexus**, app.nexusia.com.co). **locationId = `TDMnYRth8ofWhJ86uJKb`**. |
| **Dominio público** | micasavive.com (formularios de registro alojados en HighLevel). |

## 4. Despliegue (leer antes de tocar deploy)

- **Git-connected Workers Builds**: al hacer **push/merge a `main`**, Cloudflare
  reconstruye y despliega solo (~5 min). Las migraciones se aplican en ese
  build con `scripts/migrar.mjs` (ver §5).
- **Secretos** (env del worker): se toman **solo en el rebuild**. Cambiar un
  secreto en el panel NO afecta la versión viva hasta un nuevo build.
- **Configuración de build correcta** (Cloudflare → worker → Settings → Builds):
  - **Build command:** `npm run cf:build` (= `node scripts/migrar.mjs && opennextjs-cloudflare
    build`: aplica migraciones y genera `.open-next/worker.js`). ⚠️ Si aquí se pone
    solo `npx opennextjs-cloudflare build`, **las migraciones no corren** (fue el
    bug de sep-2026).
  - **Deploy command:** ⚠️ **CORREGIDO EL 12-OCT-2026: es
    `opennextjs-cloudflare deploy`, NO `npx wrangler deploy`.** Este archivo dijo
    lo segundo durante semanas y **era falso**; se vio en el rastro de un build
    fallido (`at async deployCommand (@opennextjs/cloudflare/dist/cli/commands/
    deploy.js)`). **La diferencia importa de verdad:** `wrangler deploy` NO llama
    a `getPlatformProxy()` y `opennextjs-cloudflare deploy` **SÍ**, así que el
    despliegue monta la emulación local de los bindings y puede fallar por cosas
    que al build no le pasan — exactamente lo de Hyperdrive del 12-oct. Con la
    suposición vieja ese fallo era imposible de prever.
    ⚠️ `npx wrangler versions upload` **sube pero NO activa** → el sitio no cambia.
  - **⚠️ EL BUILD Y EL DESPLIEGUE SON DOS ETAPAS, Y FALLAN POR SEPARADO.** En el
    panel se ven como **Building** y **Deploying** con su tiempo cada una. Un
    «Building ✅ 23 s · Deploying ❌ 13 s» NO es un error de compilación: es que
    el worker se construyó bien y no se pudo activar. **Mirar cuál de las dos
    está en rojo antes de buscar la causa**, o se pierde media hora leyendo el
    log equivocado.
  - **⚠️ Y UN BUILD DE RAMA EN VERDE NO PRUEBA QUE EL DE `main` VAYA A PASAR**,
    porque la rama **no ejecuta el Deploy command**. El 12-oct el mismo commit
    salió **Ready** en la rama y **Failed** en `main`: esa discrepancia es la
    pista de que lo que falla es el despliegue, no el código.
  - `wrangler.jsonc` ya incluye `build.command = npx opennextjs-cloudflare build`
    como respaldo, para que el worker se compile aunque el «Build command» del
    panel esté vacío (eso rompió despliegues en ago-2026).
- **Verificar si un deploy ya está vivo** (desde Claude, sin panel):
  `curl -s -o /dev/null -w "%{http_code}" -X POST <URL_worker>/api/integraciones/highlevel/llamada -H 'content-type: application/json' -d '{}'`
  → **401** = desplegado (ruta existe, pide secreto). **307** = aún NO desplegado
  (redirige a `/ingresar`; la ruta no está en el bundle).
- URL del worker: `https://sistema-iglesia-vive.viveministeriointernacional.workers.dev`
- **⚠️ HAY UN SEGUNDO WORKER EN LA CUENTA, Y NO ES BASURA: `recordatorio-casas-de-fe`.**
  Veinte líneas escritas a mano en el editor del panel (no sale de este repo, no
  tiene build ni despliegue automático). Su único oficio es tener los **Cron
  Triggers** que el worker principal no puede tener (§12.2) y llamar al webhook
  `POST /api/recordatorios/casas-de-fe`:
  - `0 11 * * *` → 6:00 a. m. Colombia → `?tipo=DIA`
  - `0 0 * * *` → 7:00 p. m. Colombia → `?tipo=NOCHE_ANTES`
  - secreto del worker: variable **`SECRETO`** (el valor va también en el worker
    principal como **`RECORDATORIOS_SECRET`**; los dos tienen que coincidir).
  - **Cómo comprobar que está vivo sin entrar al editor:** pedirle su URL
    (`https://recordatorio-casas-de-fe.viveministeriointernacional.workers.dev`)
    → **404 «Este worker solo trabaja por horario.»** = su código está puesto ·
    **200 «Hello World!»** = se quedó en la plantilla y **no dispara nada**.
  - **Si alguien lo borra, los recordatorios se apagan en silencio.** No tiene
    nada que avise.
- **Secretos del worker principal que no están en ningún otro sitio:**
  `HIGHLEVEL_WEBHOOK_SECRET` (los tres webhooks del CRM) y **`RECORDATORIOS_SECRET`**
  (solo el recordatorio de Casas de Fe). ⚠️ **Cloudflare NO deja volver a leer un
  secreto guardado.** El de HighLevel solo se puede releer entrando a un paso
  Webhook de un flujo del CRM; el de recordatorios no se puede releer en ninguna
  parte, así que si se pierde **se cambia en los dos workers a la vez**.
- **No hay credenciales de Cloudflare en el entorno** → no puedo hacer
  `wrangler deploy` yo mismo; el deploy pasa por Workers Builds (merge del usuario).

## 5. Convención de ramas / git

- Desarrollar en la rama de trabajo (actual: `claude/project-thread-stgv39`)
  y **fusionar a `main` yo mismo, con la autorización del usuario y sin abrir PR**
  (§2, cambiado el 22-oct-2026).
- Tras fusionar, **reiniciar la rama desde `main`**
  (`git fetch origin main && git checkout -B <rama> origin/main`) y poner el
  trabajo nuevo encima. Nunca apilar sobre historia ya fusionada.
- ⚠️ **Lo que NO cambia por dejar de abrir PR: hay que comprobar que el merge
  entró ENTERO.** `git log --oneline origin/main..<rama>` vacío y los padres del
  merge iguales a la cabeza de la rama (§12.2). Ha fallado cinco veces, y
  fusionar yo no lo vuelve imposible — solo cambia de quién es el descuido.
- **Migraciones: automáticas en cada despliegue.** Basta crear la carpeta en
  `prisma/migrations/<timestamp>_<nombre>/migration.sql` y fusionar: el build
  ejecuta `scripts/migrar.mjs` (vía `wrangler.jsonc` → `build.command` y
  `npm run cf:build`), que aplica lo que falte y lo registra en la tabla
  `app_migration`. Las 26 migraciones anteriores a `20260903230000` son la
  «base» (ya estaban en Supabase; se registran sin ejecutar). Requiere el
  **secreto de build `DATABASE_URL`** en Cloudflare (Settings → Builds → Build
  variables and secrets; es distinto del secreto de runtime). Sin él, el script
  avisa y no hace nada — el deploy no se rompe, pero la base no se migra.
  Si una migración falla, el build falla a propósito. Ya no hace falta
  `apply_migration` por MCP (el usuario lo tiene bloqueado por permisos).

## 6. Integración HighLevel (webhooks)

### Los TRES formularios públicos (mapa: link → formulario → webhook)

**Esto es lo primero que hay que mirar cuando «algo no llega».** Los nombres se
parecen muchísimo y ya nos costó tiempo dos veces.

| Link público (micasavive.com) | Formulario en HighLevel | Campos propios (`contact.…`) | Webhook del sistema | Qué hace |
|---|---|---|---|---|
| `/registro/nuevo` | **Registro Nuevo** (`R3al3ZYXNvV72rNUFi4p`) | `gender`, `invitado_por`, `tipo_de_invitacion`, `iglesia_actual`, `telefono_2_whatsapp`, `hora_llamada`, `peticion_oracion` | `/registro-nuevo` | **Alta de persona nueva** → crea la ficha + Operación 72 en **INICIADA** y reparte consolidador. **Es el formulario que usa el equipo de consolidación** para meter gente nueva. |
| `/registro/primera-llamada` | **Primera Llamada** (`vBWEMOXsEg2Bq5affr7H`) | `estado_primera_llamada` (**MULTIPLE_OPTIONS** → llega como arreglo), `observacion_primera_llamada_peticion`, `casa_de_fe` | `/visita` | **EL formulario de llamadas.** Contestó → CONTACTADA · no contestó → SEGUIMIENTO. |
| `/registro/primera-llamada/linea` | **Registro Llamada Línea** (`07rGKuRchJO15bxL2Unj`) | `confirmacion_de_visita`, `fecha_visita` (+ `estado_primera_llamada_linea`, `fecha_…`, `observacion_…`) | `/visita` | **EL formulario de visitas** → VISITA PENDIENTE. Su nombre engaña: dice «Llamada Línea» pero se usa **solo para visitas**. |

**Reparto definido por el usuario (4-sep) — cada formulario tiene UN oficio:**
- `/registro/nuevo` → **registrar personas nuevas** (crea la Op72 en INICIADA).
- `/registro/primera-llamada` → **registrar llamadas**, y es el **ÚNICO** para eso.
- `/registro/primera-llamada/linea` → **registrar visitas**, y es **exclusivo** para eso.

⚠️ **El nombre del tercero engaña**: el formulario se llama «Registro Llamada
Línea» y la URL dice `primera-llamada`, pero **es el de visitas**. Sus campos de
llamada (`estado_primera_llamada_linea`…) el parser los sigue aceptando como red
de seguridad —si vienen, registran el intento y mueven la tarjeta igual—, pero
en el uso real ese formulario se llena para agendar la visita.

⚠️ **«Primera Llamada» y «Registro Llamada Línea» son formularios DISTINTOS con
campos DISTINTOS.** `extraerVisita` (`highlevel.ts`) lee los dos juegos de
campos, por etiqueta, clave o id. Si aparece un formulario nuevo, hay que
añadir sus claves ahí o lo que se llene se descarta en silencio.

**Regla de negocio (definida por el usuario, 4-sep):** el equipo de
consolidación **NO tiene acceso a la plataforma**; trabaja solo con estos
links. Por eso **el formulario es el registro**: es lo único que mueve la
tarjeta. Las marcaciones del discador de HighLevel llegan a `call_log` y se ven
en `/administracion/llamadas`, pero **NO mueven Operación 72** — son evidencia
de que se llamó, y sirven para detectar a quien marca pero no registra.


- **Registro de personas:** `POST /api/integraciones/highlevel/registro-nuevo`.
  Header `x-iglesia-webhook-secret` = env `HIGHLEVEL_WEBHOOK_SECRET` (valor vive en
  Cloudflare, **no** en el repo). Workflow en HighLevel: «Se llenó Formulario
  Registro Nuevo» → paso Webhook.
- **Seguimiento de la línea (visitas):** `POST /api/integraciones/highlevel/visita`.
  Mismo secreto. Ver bitácora 2026-09-03.
- **Llamadas:** `POST /api/integraciones/highlevel/llamada`. Mismo secreto.
  Guarda en tabla `call_log`. Workflow en HighLevel: trigger **«Detalles de la
  llamada»** → acción **Webhook** (POST, header del secreto, y datos:
  `userId={{user.id}}`, `contactId`, `direction`, `callStatus`, `callDuration`,
  `from`, `to`, `callId`). Parser tolerante en `src/lib/llamada-highlevel.ts`.
- **El dueño del contacto (consolidador) viaja en DOS momentos**, y hasta el
  20-oct solo viajaba en uno: al **cambiarlo** (`exportarConsolidador`, desde
  `consolidador.ts`) y, desde ese día, también al **crear** el contacto
  (`exportarContactoNuevo`). ⚠️ Al crear **se pregunta primero** quién es el
  dueño (`consultarDuenoDelContacto`) y **solo se escribe si está vacío**: el
  `upsert` puede devolver un contacto que ya existía con dueño puesto a mano, y
  eso manda sobre nuestra regla automática.
  ⚠️ **Y una persona SIN teléfono y SIN correo no se puede exportar**:
  `/contacts/upsert` la rechaza, el error se traga (best-effort) y **queda sin
  enlace**, así que ningún dato suyo sincroniza nunca. Pasó con Saray Barreiro
  el 20-oct, y era la única de 154.
- **⚠️ EL WHATSAPP DE ESTE CRM NO MANDA TEXTO LIBRE: SOLO PLANTILLAS APROBADAS
  POR META.** Es la regla que gobierna todo lo de abajo y la descubrimos tarde
  (22-oct), con el recordatorio ya construido. La acción «WhatsApp» de un flujo
  pide una **plantilla** obligatoria, y la plantilla lleva el texto fijo con
  huecos `{{1}}`, `{{2}}`… que se mapean a campos del contacto.
  **Lo que de verdad limita el diseño:** el **valor** de una variable **no puede
  llevar saltos de línea**, ni tabuladores, ni cuatro espacios seguidos. La
  plantilla sí puede tener los párrafos que quiera — la restricción es sobre lo
  que se mete en el hueco. Así que **el mensaje se parte en dos**: el saludo y el
  cierre viven en la plantilla, y del sistema solo viaja el centro, **en una sola
  línea**.
  Las plantillas viven en **Configuración → WhatsApp → Plantillas** (68 el
  22-oct, casi todas «Activo»). La del recordatorio es `recordatorio_casa_de_fe`.
- **⚠️ LA PLANTILLA VIVA DEL ACCESO AL TALLER ES `acceso_taller_casa_de_fe_v2`**
  (creada por API el 26-nov, APPROVED, id `2552377041914702`).
  **⚠️ CORREGIDO EL 27-NOV, Y LA CORRECCIÓN ES MÍA: «re-elegir la plantilla no
  refresca la copia» NO ESTÁ PROBADO, y lo escribí aquí como si lo estuviera.**
  Lo que pasó el 26-nov fue que el mensaje siguió llegando con el cuerpo
  original después de que el usuario dijera que re-eligió la plantilla, y yo
  concluí que HighLevel no suelta su copia ni al re-elegirla. **El 27-nov se
  pudo medir, y dice otra cosa mucho más simple: el flujo del taller tiene
  `updatedAt` del 19-nov y `version 4`** —se lee por la API, `GET /workflows/?
  locationId=…`—, **así que ese cambio NUNCA SE GUARDÓ.** No hay ningún caché
  misterioso: hay un formulario que no se guardó o no se publicó.
  **Lo que sí sigue siendo cierto y medido** es lo de abajo: una plantilla con
  **más variables** que casillas mapeadas hace que Meta rechace cada envío. Eso
  es otra cosa, y es lo que de verdad costó el mes.
  ✅ **Y el `_v2` no sobra aunque la causa fuera otra**: un nombre nuevo no tiene
  copia que conservar, así que funciona sea cual sea la explicación. Pero **no
  se vuelve a crear un `_v3` sin antes mirar `updatedAt`**: la primera pregunta
  es si el cambio se guardó, no si la otra herramienta lo cacheó.
  ⚠️ **Y mientras el flujo apunte a la plantilla vieja, su cuerpo manda sobre
  todo lo que yo cambie en Meta**: fija el saludo, la frase «Ya quedaste en tu
  Casa de Fe» (sin género, que es justo lo que el usuario pidió cambiar), el
  renglón que presenta el enlace y el cierre «Cuando termines uno». **Dentro de
  ese marco el «inscrito/inscrita» es inalcanzable.** La forma de saber cuál
  está puesta, sin entrar al panel: leer el historial del contacto y mirar la
  última línea — **«Cuando termines un taller»** = la nueva · **«Cuando
  termines uno»** = la vieja.
  **El mapeo de la `_v2`, que son las mismas dos casillas de siempre:**
  `{{1}}` → **`{{contact.nombres}}`** · `{{2}}` →
  **`{{contact.enlace_de_talleres}}`**.
- **⚠️ EL `{{1}}` YA NO LEE EL FIRST NAME DE HIGHLEVEL, SINO EL CAMPO
  «Nombres»** (`contact.nombres`, id `Yya825AtApDPtLXRPdZX`, creado por API el
  26-nov). El motivo está medido: **el First Name del CRM está cortado por el
  primer espacio en 52 de los 538 contactos enlazados**, así que el saludo decía
  «¡Hola, Juan!» a Juan Felipe. El sistema escribe ahí `person.first_name`
  **entero**, sin pasar por `nombreDePila()` — que es la función que corta
  (§12.6).
  ⚠️ **Y EN «Enlace de talleres» VA EL MENSAJE ENTERO, NO SOLO EL ENLACE.** El nombre del
  campo miente a propósito: lleva la confirmación (casa, día, hora, dirección,
  líder, qué llevar) **y el enlace al final**, todo en una línea, porque es el
  único campo que la acción del flujo tiene mapeado. Lo arma
  `mensajeDeAccesoEnUnaLinea` en el catálogo. Quien busque un enlace limpio para
  copiar **no lo va a encontrar ahí suelto**: está al final del párrafo.
  **El campo «Confirmacion de casa de fe» se sigue escribiendo** con el texto
  limpio: no lo lee nadie hoy, pero **es lo que habría que mapear como `{{2}}`
  el día que el flujo se pueda arreglar de verdad**.
  ⚠️ **POR QUÉ FRACASÓ EL CAMINO DE TRES VARIABLES, QUE ES LA LECCIÓN:** el
  19-nov la plantilla pasó a tres (`{{2}}` = confirmación, `{{3}}` = enlace) y
  el usuario remapeó el flujo, **y siguió fallando**. La causa: **la acción de
  WhatsApp del flujo guarda su propia copia de la plantilla**, y remapear sobre
  esa copia vieja **no añade la tercera casilla** — el flujo mandaba dos valores
  para una plantilla de tres y **Meta rechazaba cada envío**, sin que nada en
  HighLevel lo dijera. Para refrescarla hay que **volver a elegir la plantilla
  en el desplegable de la acción** (o borrar la acción y añadirla de nuevo).
  **Medido con un antes y un después sobre el mismo número**: 2 variables con 2
  mapeadas → `read` (19-nov); 3 con 2 → `failed` (25-nov). **Y costó una persona
  real**: Milena Saenz, que entró el 24-nov, **no tiene correo**, y su único
  camino falló.
  ⚠️ **Y la frase de qué pasó vive AHORA en la variable, no en el texto fijo.**
  Tenía que decir «ya quedaste **inscrito**» / «**inscrita**» (pedido del
  usuario, 19-nov) y el texto fijo es el mismo para todos, así que no podía
  llevar género. Lo decide `person.gender`: **30 mujeres, 22 hombres y 9 sin el
  dato** de 61 miembros, y para esos 9 hay una frase neutra en vez de un hueco.
  ✅ **APPROVED en Meta el 24-nov**, y el texto nuevo **comprobado vivo** con un
  ingreso real del 21-nov (su campo del CRM empieza por «Ya quedaste inscrito»).
- **✅ CÓMO SABER SI UN WHATSAPP SALIÓ DE VERDAD, QUE ES LO QUE FALTABA DESDE EL
  22-OCT:** el historial de conversaciones del CRM **sí se lee por la API**.
  `GET /conversations/search?locationId=…&contactId=…` da el id de la
  conversación y `GET /conversations/{id}/messages` los mensajes, **con la
  cabecera `Version: 2021-04-15`** (con `2021-07-28` no sirve). Cada mensaje
  trae `messageType` (`TYPE_WHATSAPP`), `direction` y **`status`**: `read`,
  `delivered` o `failed`. **Eso es la última milla ajena, por fin legible** — la
  diferencia entre «el CRM aceptó nuestra escritura» y «el mensaje llegó».
  ⚠️ Un `failed` **no se interpreta solo**: mirar si ese contacto recibió alguno
  alguna vez, porque un número que no está en WhatsApp falla siempre y parece
  un fallo nuestro.
- **El recordatorio de Casas de Fe, por WhatsApp**: el sistema escribe **el
  centro del mensaje, en UNA línea** (`variableDeWhatsApp`, que termina
  aplanando cualquier espacio en blanco para que no se cuele un salto) en el
  campo **«Recordatorio de casa de fe»**, y mueve la etiqueta
  **`casa-de-fe-recordatorio`**, que es la que dispara el flujo. El campo se busca **por nombre** con `buscarIdsDeCampos`, así que no
  hay ningún id que copiar.
  ⚠️ **La etiqueta se QUITA y se vuelve a poner.** El workflow escucha «se
  añadió esta etiqueta»; del segundo día en adelante ya está puesta, añadirla
  otra vez no es un cambio y **el mensaje no sale**. Sin eso el recordatorio
  funciona un día y nunca más.
  ⚠️ **Y si el campo no existe, no se toca la etiqueta**: aquí el campo **es**
  el mensaje, así que disparar sin él manda un WhatsApp vacío. (El acceso al
  taller hace lo contrario a propósito: ahí falta un dato, no el mensaje.)
- **Cómo está armado el envío del recordatorio, de punta a punta** (montado y
  verificado el 22-oct; esto es la lista a repetir si alguien lo rehace):
  - **Plantilla `recordatorio_casa_de_fe`**, idioma Spanish, categoría
    **Utility** — aprobada por Meta **en 12 minutos**. Su cuerpo lleva el texto
    fijo: «¡Hola, {{1}}! Este es tu recordatorio de Casa de Fe.» · `{{2}}` ·
    «Puedes ver las direcciones y los detalles en el correo que te enviamos.»
    Sin encabezado y **sin botones** (prometer un botón que no existe es una de
    las dos sospechas del rechazo de la otra).
  - **Las variables se eligen del selector, no se escriben:** `{{1}}` →
    `{{contact.first_name}}`, `{{2}}` → `{{contact.recordatorio_de_casa_de_fe}}`.
    ⚠️ Si se teclean, **Meta aprueba igual** —para ella el texto es válido— y
    el WhatsApp llega con `{{contact.…}}` escrito tal cual.
  - **Flujo «Recordatorio Casa de Fe · WhatsApp»**: activador **Etiqueta de
    contacto** → filtro **Etiqueta añadida** → `casa-de-fe-recordatorio`; una
    sola acción **WhatsApp** con esa plantilla.
  - **⚠️ DOS AJUSTES DEL FLUJO QUE LO APAGAN EN SILENCIO SI ESTÁN AL REVÉS**
    (Configuración, dentro del flujo):
    1. **«Permitir reentrada» ENCENDIDA.** Si está apagada, cada persona recibe
       el aviso **una vez y nunca más** — y no da ningún error. Es la misma
       trampa que la etiqueta que se quita y se vuelve a poner, un nivel más
       arriba: de nada sirve volver a ponerla si el flujo no deja entrar.
    2. **«Ventana de tiempo → Hora específica» APAGADA.** Retiene los mensajes
       fuera de la franja, y **los dos disparos (6:00 a. m. y 7:00 p. m.) están
       fuera de cualquier franja de oficina**: el aviso de las 6 llegaría a las
       9, después de la casa de las 7. Saldría, pero inútil.
    «Detener en respuesta» también apagada: si no, el líder que conteste el
    WhatsApp se corta su propio flujo.
  - **Las ramas `Undelivered` · `Ok.` · `Time Out`** las genera «Enable
    branches» y hoy **no hacen nada** (las tres van a FINAL). **Se dejan a
    propósito:** son el estado de entrega que el CRM devuelve, así que
    `Undelivered` es **el sitio donde colgar el aviso de fallo** — el agujero
    por el que se escaparon los 56 WhatsApp del taller.
  - **No activar «Enable Marketing Messages»**: reclasifica el envío como
    marketing y la plantilla está aprobada como Utility.
- **✅ CERRADO EL 19-NOV, Y LA CAUSA NO ERA META: EL FLUJO ESTABA VACÍO.**
  Primero por la API de Meta con el token nuevo: la cuenta tiene **76 plantillas
  y las 76 están APROBADAS**; `codigo_ingreso_escuela` **ya no existe** y en su
  lugar hay **`acceso_taller_casa_de_fe` · APPROVED · UTILITY**. Y después, al
  mirar HighLevel: **el flujo de la etiqueta `casa-de-fe-taller` existía sin una
  sola acción dentro**. O sea que el sistema ponía la etiqueta, el flujo se
  disparaba y **no hacía nada** — la plantilla aprobada nunca se llegó a usar.
  ⚠️ **Esto corrige lo que este archivo dijo durante un mes** («la plantilla está
  rechazada»): era verdad en octubre y dejó de serlo sin que nadie lo apuntara,
  y encima **tapaba la causa de verdad**, que estaba un paso más allá y en una
  pieza que la API de Meta no alcanza. Es §12.6 en su forma más caruca: *un
  estado ajeno es una foto con fecha, no una regla* — y una foto equivocada
  **impide buscar la causa real**, porque ya hay una explicación que encaja.
  **✅ El usuario construyó el flujo el 19-nov y el WhatsApp de prueba llegó**,
  con su nombre y su enlace. Es la primera vez que ese canal entrega algo desde
  el 2-oct.
  **⚠️ Y lo que queda por saber: si «Permitir reentrada» está encendida.** Se
  disparó un segundo envío de prueba al mismo contacto y nadie ha dicho si
  llegó. Si está apagada, cada persona recibe el acceso **una vez y nunca más**
  —y un reenvío es justo cuando alguien dice «no me llegó» (§6, el recordatorio
  tiene la misma trampa).
  **Lo de abajo queda como historia de lo que pasó entre el 2 y el 21-oct**, que
  es donde está la lección:
- **⚠️ EL WHATSAPP DEL ACCESO AL TALLER NO FUNCIONÓ DURANTE TRES SEMANAS** (del
  2 al 21-oct). Su plantilla de entonces, `codigo_ingreso_escuela`, estaba
  **Rechazada** por Meta — y entretanto el sistema registró
  **`casa_de_fe.acceso_enviado` 56 veces** entre el 2 y el 21-oct: escribió los
  campos, movió la etiqueta, y Meta no mandó nada. Solo salieron los correos.
  **Nadie se enteró en tres semanas porque el sistema no puede saber qué hace el
  CRM con la etiqueta una vez puesta.**
  **El daño medido el 22-oct, que es más pequeño de lo que parece:** 56 envíos
  son **46 personas distintas**; **42 tenían correo y el correo sí salió**, así
  que los que **no recibieron nada son 14 envíos — 13 personas sin correo**, y
  **las 13 tienen celular y enlace al CRM**, o sea que son alcanzables.
  ⚠️ **Y había un SEGUNDO fallo, independiente de Meta:** `exportarAccesoAlTaller`
  **solo añadía la etiqueta, no la quitaba** (al revés que el recordatorio), así
  que **los 10 reenvíos no habrían disparado nada ni con la plantilla
  aprobada** — y un reenvío es justo cuando alguien dice «no me llegó».
  Arreglado el 22-oct: ahora la quita y la vuelve a poner.
  ⚠️ **Y «Actividad del día» afirmaba «se lo mandó por correo y WhatsApp»**,
  que era falso: `porWhatsapp` solo significa que **el CRM aceptó nuestra
  escritura**. Ahora dice «los dejó encargados por WhatsApp», que es el hecho
  que sí es nuestro. HighLevel no enseña el motivo del
  rechazo; las dos sospechas son que un **código de 6 dígitos** obliga a la
  categoría *Authentication* (está como *Marketing*) y que el texto promete «el
  botón de aquí abajo» **sin que la plantilla tenga botón**.
  **La comparación del 22-oct las respalda**, aunque no las demuestre: misma
  cuenta, mismo día, mismas variables de campo personalizado —
  `recordatorio_casa_de_fe`, **Utility**, sin código y sin botones, **aprobada
  en 12 minutos**; `codigo_ingreso_escuela`, **Marketing**, con código de 6
  dígitos y prometiendo un botón, **rechazada**. Es la receta para arreglarla:
  recategorizar y sacar el código del cuerpo.
- **El aviso de una petición, por WhatsApp** (13-nov): campo **«Aviso de
  petición»** + etiqueta **`peticion-aviso`**, con la misma mecánica del
  recordatorio (el campo **es** el mensaje, así que si no existe **no se toca la
  etiqueta**; y la etiqueta **se quita y se vuelve a poner**). ⚠️ **El id del
  campo se resuelve UNA vez para los 15 destinatarios**, no uno por persona.
  **✅ VIVO Y PROBADO CON UN CASO REAL DESDE EL 26-NOV.** Es el único canal de
  WhatsApp de este sistema que está demostrado de punta a punta.
  - **Plantilla `aviso_peticion_v2`** · **APPROVED** · Utility · `es` · id
    `1521844784336370`, con **2 variables**. La creó el usuario desde HighLevel
    (no por la API de Meta), que es **el camino bueno**: así HighLevel la tiene
    en el desplegable de la acción desde el primer segundo. La vieja
    `aviso_peticion` (`3363707660685411`) sigue aprobada y sin usar.
  - Su último renglón dice **«estás en la lista de avisos de oración»**, y no
    «eres parte del equipo pastoral», porque **6 de los 15 no son pastores**
    (3 administradoras y los 3 mentores de la mesa ministerial). Es la señal
    para saber de un vistazo qué plantilla está puesta.
  - **Flujo «Aviso de petición · WhatsApp»** (`cccbfedb-d85b-4c2d-8fe9-e7b6ffd4a099`),
    **`published`, versión 4, 26-nov 22:15 UTC**.
  - **✅ «Permitir reentrada» ENCENDIDA, comprobada con DOS disparos seguidos**
    al mismo contacto: dos entradas, dos mensajes, 2 minutos de diferencia. ⚠️ Y
    la lección de método: **el primer disparo no prueba la reentrada**, porque
    es la primera entrada de esa persona al flujo. Hay que disparar dos veces.
  - ⚠️ **La «Ventana de tiempo» NO está comprobada.** Las dos pruebas y el caso
    real cayeron entre las 5 y las 5:30 de la tarde, dentro de cualquier franja
    de oficina, así que habrían salido igual con la ventana puesta. Solo lo
    prueba una petición de madrugada.
  - **El primer caso real: María Isabella Gaitán Tovar, 26-nov 17:32:54.** La
    cadena entera tardó **5 segundos** (17:32:57 los 16 correos aceptados ·
    17:32:58-59 los 15 WhatsApp) y salió **12 `delivered` y 3 `read`, cero
    fallos**. ✅ **Y Ruth Bonilla contestó a los 98 segundos** («Amen oramos en
    el nombre del señor Jesuscristo»): la primera respuesta pastoral que
    produce este canal.
  - **⚠️ Y lo que ese caso destapó, que es el valor de haberlo medido: las DOS
    consejerías anteriores nunca salieron por WhatsApp.** La del 25-nov (María
    del Carmen) y la del 13-nov (Leidy Ibáñez) tienen las dos
    `porWhatsapp: true` y `whatsappEncargados: 15` en la auditoría, y al leer el
    historial del CRM en sus ventanas exactas hay **cero mensajes** en los cinco
    contactos revisados — porque el flujo no existió hasta el 26-nov. Es §12.6
    medido con un antes y un después: **que el CRM acepte nuestra escritura no
    es que el mensaje llegue.**
  ⚠️ **`{{1}}` SE MAPEA A «Nombres», NO al First Name del CRM** (desde el
  27-nov). Antes iba al First Name y el primer aviso real lo dejó medido: de los
  15 destinatarios, **8 saludados por la mitad** —«¡Hola, Juan!» a Juan Camilo y
  a Juan Felipe, «Paola» a Paola Alejandra, «Yuli» a Yuli Katherine—, y **dos
  sin ni medio nombre**: «¡Hola, **Pastores**!» a Alejandro Facundo (la pareja
  metida en la ficha) y «¡Hola, **Pastor**!» a Luis Alberto (el título dentro
  del nombre). `exportarAvisoDePeticion` escribe ahora «Nombres» con
  `person.first_name` **entero**, en la **misma** escritura que «Aviso de
  petición» para no doblar los viajes.
  ⚠️ **Faltar «Nombres» NO bloquea el aviso** (al contrario que «Aviso de
  petición», que **es** el mensaje), y el precio es sabido: con el `{{1}}` ya
  mapeado ahí, si la escritura no entra el WhatsApp dice «¡Hola, !». Se asume
  porque callar el aviso de una consejería es peor que un saludo cojo.
  ⚠️ **Y esas dos fichas se arreglan EN LA FICHA, no en el código**: mientras
  `person.first_name` diga «Pastores Alejandro & Cristina» o «Pastor Luis
  Alberto», el campo entero saludará con eso.
- **Mapa de personal ↔ HighLevel:** en la lista «Mi personal» de HighLevel, el
  código bajo cada correo es el **user id de HighLevel**. Se guarda en
  `app_user.highlevel_user_id`. Sirve para: asignar el consolidador dueño de un
  contacto, y mapear quién hizo cada llamada. Sin ese id, la persona **no aparece**
  en el tablero de llamadas.
- **⚠️ LAS PLANTILLAS DE WHATSAPP NO SE TOCAN POR LA API DE HIGHLEVEL: SE TOCAN
  POR LA DE META.** Comprobado el 13-nov: en el catálogo oficial de la API de
  HighLevel (204 KB) **no hay ni una mención de WhatsApp**, y
  `/locations/{id}/templates` es de correo y SMS (devuelve vacío con 68
  plantillas en la cuenta). Lo que sí funciona es **Meta**, desde el 19-nov:
  - **WABA de la iglesia: `1174921127750383`.** ⚠️ **NO es el id que sale en la
    URL de Business Manager** (`selected_asset_id=1725287195428748`, que es el
    del número y da «This API is not supported for this WhatsApp Business
    Account»). El bueno sale de
    `GET /{business-id}/owned_whatsapp_business_accounts`.
  - **business_id `510555821658469`** · app propia **`Iglesia Vive API`**
    (`1595709018907873`) · usuario del sistema **`Claude`**
    (`122096989161559437`), con permiso **solo `whatsapp_business_management``**.
  - El token vive como **secreto de red del entorno** (`graph.facebook.com`), así
    que **el proxy lo inyecta y yo nunca lo veo**. `GET /me` sirve para saber si
    está puesto.
  - ⚠️ **Para crear un usuario del sistema hace falta que el portfolio tenga una
    app propia**, y Meta lo dice en un globo sobre el botón desactivado. Y
    asignar la app como «activo» **no basta**: hay que darle el **rol** dentro de
    la app, o el paso de permisos sale «No hay permisos disponibles».
  - ⚠️ **LeadConnector figura como SOCIO con acceso total sobre la WABA**, pero
    **la dueña es la iglesia** — por eso este camino funciona.
- **La API de HighLevel SÍ se puede usar** desde este entorno (esto antes decía lo
  contrario y era falso). `services.leadconnectorhq.com` responde con `curl`;
  `urllib` de Python recibe 403 del proxy, así que usar `curl`. El token PIT vive
  fuera del repo (scratchpad `.ghl-token`), nunca commitear.
- **⚠️ LO QUE SE PUEDE Y LO QUE NO, CON LOS FLUJOS Y CON EL WHATSAPP — MEDIDO EL
  27-NOV, PARA NO VOLVER A PROBARLO.** La pregunta «¿lo puedes hacer tú?» tiene
  tres respuestas distintas y todas con su error exacto:
  - **✅ LEER los flujos: SÍ.** `GET /workflows/?locationId=…` da los 43 con
    `id`, `name`, **`status`** (`draft` / `published`), **`version`** y
    **`updatedAt`**. **Es la herramienta que llevaba un año faltando**: dice si
    un flujo está publicado y **si un cambio se guardó de verdad**. No da el
    activador, ni las acciones, ni el mapeo de las variables (`GET` del flujo
    suelto es 404), así que **la etiqueta, la reentrada y el mapeo solo los
    prueba un envío real**.
  - **❌ CREAR, EDITAR o PUBLICAR un flujo: NO, y no es el token.** `POST
    /workflows/` → **403 `WORKFLOW_API_NOT_ENABLED_FOR_LOCATION`**, con el
    mensaje explícito *«This is not a token or scope problem — the API is
    currently available to selected sub-accounts and agencies only»*. Ni esta
    subcuenta ni su agencia están en la lista. **La ruta existe** (el control:
    una inventada da 404). **Un flujo lo construye el usuario a mano, siempre.**
  - **⚠️ MANDAR un WhatsApp desde el sistema, sin flujo: el token SÍ puede, pero
    no hay plantilla que darle.** `POST /conversations/messages` con
    `type: WhatsApp` pasa la autorización, y **`templateId` es un campo real**
    (`CONVERSATIONS_MSG_TEMPLATE_NOT_FOUND` lo repite por su nombre) — pero
    apunta al **almacén de plantillas propio de HighLevel, que está VACÍO** para
    esta subcuenta, y el id de Meta lo rechaza. No existe ninguna ruta que
    liste ni cree plantillas de WhatsApp ahí. Y texto libre solo entra dentro de
    la ventana de 24 h, que con los pastores **nunca está abierta**: 0 mensajes
    entrantes.
  - **❌ MANDAR por Meta directamente: NO, por un permiso que falta.** `POST
    /{phone-number-id}/messages` → **`code 10`, «Application does not have
    permission for this action»**. Al usuario del sistema se le dio solo
    `whatsapp_business_management`, no **`whatsapp_business_messaging`**.
    **Número de la WABA: `876241752241399`** (+57 322 8042438, calidad GREEN).
    ⚠️ **Y si algún día se añade ese permiso, tiene dos costes que hay que pesar
    antes**: la WABA la administra **LeadConnector como socio**, así que no está
    dicho que Meta acepte un segundo remitente sin roce; y lo que salga por ahí
    **no aparecería en el historial de HighLevel**, que es hoy la única forma de
    saber si un mensaje llegó.

## 7. Funcionalidades ya construidas (no rehacer)

- Emails de credenciales y de asignación de mentor (Resend), en creación de acceso
  y asignación de mentor.
- **Casa de Fe** como grupo con líder y miembros (misma página de Alpha).
- **Elegibilidad de mentor** por rol: `ROLES_MENTOR = [MENTOR, PASTOR, ADMIN]`
  (`src/lib/equipo.ts`). Líder de Alpha / Casa de Fe = permisos (`can_lead_*`).
- **Dar de baja / reactivar** personas (estado `RETIRADO`, `LearnerStatusChange`);
  desactiva su acceso; listado aparte en `/administracion/dados-de-baja`.
- **Ocultar dados de baja** del listado de administración salvo al buscar.
- **Búsqueda tolerante** (sin tildes/mayúsculas/exactitud): columna
  `person.search_text` + índice trigram, mantenida por trigger (`unaccent`).
  Helper `normalizarBusqueda` en `src/lib/dominio.ts`.
- **Indicadores de carga** al navegar (`(interno)/loading.tsx`).
- **1 sola conexión de BD por petición** (`PrismaPg max:1`) para no agotar el
  pooler de Supabase (evita errores 1102 / «max clients»).
- **GI · Generación Imparable**: permisos `can_lead_gi` / `coordinates_gi`,
  reparto de jóvenes (`gi_assignment`), devocional diario (`gi_devotional`) y
  observaciones (`gi_note`). Pantallas `/gi` y `/gi/[id]`. **GI no cambia la
  línea de mentoría de nadie**, y solo marca el líder de GI.
- **La red dice quién reúne, y desde el 7-dic TAMBIÉN cuelga por la Casa de
  Fe.** El árbol de «Mi red» enseña en cada renglón los grupos que esa persona
  lleva, a cuántos reúne y si es líder de GI.
  ⚠️ **CORREGIDO EL 7-DIC-2026: este renglón decía «sin cambiar de quién cuelga
  nadie», que fue la decisión del usuario el 23-sep y él mismo revirtió.** Ahora
  **los miembros de una Casa de Fe cuelgan de quien la lleva** —líder o
  encargado—, además de colgar de su mentor. El caso que lo cambió: **Hárold
  Narváez reúne cada semana a Harver y a Krystel y los dos colgaban de Juan
  Felipe**, su mentor; quien de verdad los acompaña no los veía en su red.
  **La mentoría sigue definiendo la línea y nadie se movió**: el grupo *añade*
  una rama. Son **33 ramas nuevas**, y **31 personas quedan colgando de dos
  sitios** — cada renglón dice por qué («Lo reúnes en X» · «Tu discípulo, y lo
  reúnes en X»), y un renglón sin etiqueta es por mentoría, como siempre.
  ⚠️ **SOLO CASA DE FE CUELGA, y es la quinta cosa que gobierna esa frontera**
  (acote del usuario el mismo día, después de verlo desplegado): Alpha,
  Restaurados y las mentorías **se siguen diciendo** en el renglón pero **no
  cuelgan a nadie**. Su motivo: Juan Felipe lleva «Restaura2 Jairo & Yuli» y
  **Jairo y Yuli son de la mesa ministerial** — acompañar a una pareja no es
  tenerla en tu línea, y colgarlos ahí decía algo falso de la estructura de la
  iglesia. Eran 20 ramas de Alpha, 5 de Restaurados y 3 de mentorías.
  Libs: **`arbol-ramas.ts`** (la regla, pura y con 12 pruebas, aparte porque
  `arbol.ts` habla con Prisma) y `arbol.ts`. **`elGrupoCuelgaEnLaRed` es un
  `switch` exhaustivo**: un quinto tipo de grupo **no compila** hasta que
  alguien decida si cuelga.
  ⚠️ **Y `armar` ya NO suma los indicadores de los hijos**: con 31 personas en
  dos sitios, sumar las contaba dos veces y «¿a cuántos alcanzo?» dejaría de
  cuadrar con su lista. Se recalculan sobre los **expedientes distintos** del
  subárbol (§12.6).
- **Tablero de llamadas** (solo ADMIN): tabla `call_log`, webhook, y
  `/administracion/llamadas` (global + por persona + historial individual con «A
  quién se llamó»). Libs: `src/lib/llamadas.ts`, `src/lib/llamada-highlevel.ts`.
- **Operación 72 tiene pestaña «Histórico»** (17-oct, solo ADMIN):
  `/operacion-72/historico` con la línea de movimientos del recorrido, **siete
  paneles** (uno por salto, **cada uno con su escala**, y el tope escrito
  porque es lo único que impide comparar alturas entre paneles), la gráfica de
  las tres puertas de salida y la tabla. Rango libre y grano Día / Semana /
  Mes; abre con **las últimas 8 semanas** (el defecto del informe, «esta
  semana», dejaría un solo tramo). Cada punto abre la ventana de detalle. Libs:
  `src/lib/historico-op72.ts` (+ catálogo). **Y «fuera del recorrido» es una
  lista, no una frase** (20-oct): los saltos que no son ninguno de los siete
  paneles van uno por uno y abribles, repartidos en **«Fueron por otro camino»**
  y **«No se sabe de qué lista venían»** — eran el **28 %** de lo medido y los
  dos grupos significan cosas distintas. ⚠️ El primero **NO se llama «se
  saltaron un paso»**, y la razón está medida: **31 de sus 46 son el atajo «ya
  lleva proceso»**, que salta la visita a propósito (§12.6). **Las salidas van aparte de la
  línea a propósito**: las bajas son limpiezas puntuales (198 de 211 en ocho
  días) y sumadas aplastarían la medida del trabajo semanal.
- **El correo de entrada a una Casa de Fe es una CONFIRMACIÓN DE INSCRIPCIÓN**
  (22-oct), no una entrega de talleres. Antes despachaba la inscripción en media
  línea —«ya entraste a X»— y dedicaba el resto a los 12 temas: **la persona
  quedaba inscrita sin saber cuándo ni dónde presentarse**, y los datos ya
  existían en el sistema desde septiembre, solo que no llegaban al correo
  (la función recibía únicamente el *nombre* de la casa).
  Ahora la reunión va **primero** —día, hora, dirección con su «Cómo llegar» y
  quién la lleva— y los talleres después. Libs: `casa-de-fe-bienvenida-catalogo.ts`
  (el texto, probado solo) y `correoDeInscripcionACasaDeFe` en `correo.ts`, que
  **devuelve asunto y cuerpo sin mandar nada** para poder dibujarlo con datos de
  verdad antes de darlo por bueno (§12.5).
  **Las decisiones del usuario (22-oct), con su medida:** el asunto lleva **el
  nombre de pila, no el completo** (con el completo llegaba a 77-82 caracteres y
  el celular ve unos 40); dice **«Lleva un corazón dispuesto, y una agenda y un
  lapicero para anotar»** en vez de «no tienes que llevar nada»; y nombra al
  líder **por su papel y su nombre** («avísale a tu líder de Casa de Fe, Paola
  Alejandra»). ⚠️ Y **cuando falta un dato no queda un hueco ni un «null»**,
  sino una frase que dice qué va a pasar — no es un caso raro: falta la
  dirección en **24 de las 59 casas abiertas**.
- **La etapa del recorrido se mueve SOLA al inscribir** (27-oct): entrar a una
  **Casa de Fe** o a un **Alfa** pasa a **FORTALECER**, y entrar a la **Escuela
  Ser Líder** pasa a **ENTRENAR**, **sin pedir los requisitos de
  `requisitosDeFase`** (decisión del usuario: la etapa refleja dónde está la
  persona, no el trámite). Libs: `etapa-automatica-catalogo.ts` (orden del
  recorrido, motivo → etapa, y la nota; con prueba) y `etapa-automatica.ts` (la
  escritura). Enganchado en los **cinco** sitios de inscripción: Casa de Fe,
  Alfa (inscribir y registrar desde el grupo) y Escuela (botón del líder y QR).
  ⚠️ **Solo hacia adelante**: retirar a alguien de un grupo **no** lo devuelve a
  GANAR, y quien acompaña una casa desde ENTRENAR o MULTIPLICAR no retrocede
  (eran 8 personas el 27-oct). ⚠️ **No escribe el hito de transición**
  (`VALIDACION_PASTORAL`, `GRADUACION`): afirman que alguien validó o graduó a
  la persona y aquí no lo hizo nadie. `phase_change.decided_by_id` es opcional
  desde entonces (el QR lo llena la persona) y los dos sitios que lo pintan
  dicen **«El sistema»**. ✅ **Mover a alguien a FORTALECER no lo saca del
  tablero de Operación 72**, que no filtra por etapa; solo deja de contarlo en
  la carga del consolidador.
- **Alpha, Casa de Fe, Restaurados y Mentorías son los CUATRO tipos de grupo**
  (27-oct): Restaurados es discipulado para parejas y Mentoría es discipulado
  personalizado. Los tres últimos viven en **la misma tabla**
  (`faith_house_group` + columna `kind`, enum `GroupKind`), así que comparten
  líder, encargados, miembros, día/hora/dirección, pin del mapa, calendario
  semanal, filtros de línea y la tarjeta de renombrar/borrar. Los rótulos de
  los cuatro (singular, plural, artículos, ejemplo de nombre, color del
  calendario…) salen de **un solo sitio**: `src/lib/tipo-de-grupo.ts`, con
  pruebas de la gramática que genera. Se crean desde la misma pantalla
  (`/alpha`, titulada «Grupos»), con `?tipo=restaurados|mentoria`.
  ⚠️ **SOLO CASA DE FE TIENE TALLER, Y ESO GOBIERNA CINCO COSAS**
  (`rotulos.conTaller`): el **correo** de inscripción y el **código del
  taller** solo salen ahí (decisión del usuario, 27-oct), el guarda de «falta
  día, hora y dirección» **tampoco corre** en los otros tipos (bloquearía sin
  proteger nada), el **recordatorio diario** filtra `kind = 'CASA_DE_FE'`, el
  **permiso de revisar el taller** se acota igual — sin eso, abrir una
  mentoría se lo habría dado a su líder **en silencio**, porque ese permiso lo
  da la pertenencia al grupo — y desde el **7-dic** también **quién cuelga en
  el árbol de «Mi red»** (`elGrupoCuelgaEnLaRed`). Entrar a Restaurados o a una
  mentoría **sí** mueve la etapa a FORTALECER.
  **Esta frontera es la respuesta por defecto cuando se añade algo que depende
  del grupo**: el 7-dic la regla del árbol se construyó para los cuatro tipos y
  el usuario tuvo que acotarla después — estaba escrita y no se buscó.
- **Un grupo creado por error se puede RENOMBRAR y BORRAR** (23-oct): tarjeta
  «ESTA CASA DE FE» / «ESTE ALPHA» al final de la ficha, con «Cambiar el nombre»
  y un botón rojo que abre una ventana que **dice qué desaparece y qué no** y
  pide **escribir el nombre**. Libs: `borrar-grupo-catalogo.ts` (el texto, con
  su prueba), `grupos-administrar.ts` (las escrituras),
  `components/administrar-el-grupo.tsx`. **Permiso: quien podría haber abierto
  el grupo y además lo administra** — ningún permiso nuevo. ⚠️ **Se puede borrar
  CON gente dentro a propósito**, y el porqué está medido en §12.6. Borrar no
  toca el expediente de nadie. **La inscripción, además, exige que la casa tenga
  día, hora y dirección** antes de dejar inscribir (bloquea; eran 24 de 59 casas
  el 22-oct).
- **Recordatorio de las Casas de Fe** (21-oct): correo + WhatsApp al **líder**,
  a sus **encargados** y al **mentor de la línea**, con las casas que se reúnen
  ese día. Libs: `src/lib/recordatorio-casas-de-fe.ts` (+ catálogo), webhook
  `POST /api/recordatorios/casas-de-fe`. **Lo dispara un WORKER APARTE de
  Cloudflare, `recordatorio-casas-de-fe`**, de 20 líneas, con dos Cron Triggers:
  `0 11 * * *` (6:00 a. m. Colombia → `tipo=DIA`) y `0 0 * * *` (7:00 p. m. →
  `tipo=NOCHE_ANTES`). ⚠️ **No es un cron del worker principal** porque OpenNext
  solo exporta `fetch` (§12.2), y ⚠️ **no es un workflow de HighLevel**, que era
  el plan del 21-oct: **esa cuenta no tiene NINGÚN activador por horario**. Usa
  su propio secreto `RECORDATORIOS_SECRET` (§4). **Cuatro reglas que
  lo sostienen:** un aviso por **persona y día**, no por casa (el líder que más
  lleva tiene 7 casas y el mentor con más línea recibiría 19 avisos semanales);
  **si la casa se reúne antes de las 9:00 a. m. el aviso sale la noche
  anterior** — eran tres casas el 21-oct (06:00, 07:00 y 08:34) y al día
  siguiente ya eran **seis**, así que la regla vale más de lo que parecía; es
  **idempotente** por el índice único de `faith_house_reminder` (usuario · día ·
  tipo), así que el disparo se puede reintentar; y **las direcciones van solo
  al correo**. El WhatsApp sale por **etiqueta + campo personalizado**, igual
  que el acceso al taller.
- **Testimonios de milagros** (15-nov): enlace público **`/milagros`** («Cuéntanos
  tu milagro»: nombre, celular, edad y testimonio; el diseño lo hizo el usuario)
  y la vista **«Testimonios»** (`/testimonios`, PASTOR y ADMIN de entrada), con
  «Ya nos comunicamos», búsqueda, WhatsApp, QR y descarga a Excel. Tabla
  `testimony`, **sin `person_id` a propósito** (no se enlaza a ninguna ficha) y
  **sin aviso**: las dos cosas las decidió el usuario. Libs:
  `testimonios-catalogo.ts` (con prueba) y `testimonios.ts`.
- **Cada petición nueva avisa a los pastores y a la mesa ministerial** (13-nov):
  correo a las cuentas activas con **`app_user.receives_prayer_alerts`**, que es
  un interruptor en Administración y **NO un permiso de vista** (no abre ni
  cierra pantallas). Hoy son **16**: los 9 pastores y 4 administradores activos
  más **Jairo Esquivel, Yuli Perdomo y Ruth Bonilla** (mentores de la mesa
  ministerial; el usuario dijo explícitamente «no son pastores» y «no quiero
  cambiar los permisos»). ⚠️ **No se deriva del rol a propósito**: derivarlo
  obligaría a hacerlos pastores solo para que les llegue el correo.
  ⚠️ **Solo avisa de las de origen `PERSONA`** (las del link público), y está
  medido: **22 de las 24 peticiones de noviembre vinieron del formulario de
  REGISTRO**, que ya reparte consolidador y llama — avisar de todas serían ~960
  correos al mes y nadie los abriría. El **botón «Verla en la plataforma» se
  pinta solo a quien puede abrir Oración** (Jairo, Yuli y Ruth no la tienen).
  **Una reservada no lleva ni el nombre ni el celular al correo**, que es el
  sitio por donde eso se escaparía.
  ⚠️ **CORREGIDO EL 27-NOV: este renglón decía «el WhatsApp sale solo cuando
  pide que alguien llame» y era FALSO desde el 19-nov.** Sale **en las tres**
  —oración, consejería y proceso—, decisión del usuario con la medida delante
  (por el link entran unas 2-5 peticiones al mes, así que no hay avalancha que
  silencie el canal). Comprobado el 26-nov con un caso real de **solo oración**:
  salió a los 15. `urgeLlamar` **sigue vivo pero ya no decide esto**: decide el
  asunto del correo y la frase «esto pide que alguien llame».
  **Lo que NO cambia con el tipo es a quién le llega**: siempre los mismos **16
  por correo y 15 por WhatsApp** (el 16º es «Administración Iglesia Vive», sin
  celular). Medido en las cuatro peticiones con auditoría, dos de ellas de
  consejería: las cuatro dan `destinatarios: 16` y `whatsappEncargados: 15`.
  **Lo que sí cambia es el texto**: el asunto pasa de «Petición de oración:
  X» a «Pide consejería: X» o «Quiere iniciar un proceso: X», y el correo
  añade el renglón «**Esto pide que alguien llame**, no solo que oremos».
  Libs: `aviso-de-peticion-catalogo.ts` (texto y decisiones, 11 pruebas),
  `aviso-de-peticion.ts`, `correoPeticionNueva`, `exportarAvisoDePeticion`.
- **El tablero de Operación 72 dice cuánto se movió** (16-oct): encima de cada
  contador de «Ver solo» va un **⊕ con cuántas entraron** a esa lista en el
  periodo, y al final un **⊖ rojo con cuántas salieron** de Operación 72; los
  dos abren la ventana de detalle. El tablero tiene **selector de periodo**
  (Hoy · Esta semana · Semana pasada · Este mes), de `atajosDelInforme`, así que
  la semana es **de viernes a viernes** como en el informe. Lib:
  `src/lib/movimiento-op72.ts` (+ su catálogo). **Tres reglas que lo sostienen:**
  un giro en el sitio (volver a llamar y que no conteste) **no es una entrada**;
  el ⊖ son **tres puertas** (entregada / asistente / baja) y la ventana las
  separa; y la consulta **no recorre `audit_log`** (21 ms en vez de 115) porque
  entra por `created_at` y luego por `(entity_type, entity_id)`.
- **El informe se abre al clic, y Operación 72 tiene histórico** (16-oct): los
  **seis recuadros** (personas nuevas, llamadas, visitas, entregadas, hitos,
  bajas) abren una ventana con quiénes fueron, el día, la hora y quién lo hizo;
  y el bloque **«Cómo se movió Operación 72»** enseña los saltos de columna del
  periodo, cada uno abrible. **El desglose no se carga hasta que se hace clic.**
  Libs: `src/lib/informe-detalle.ts` y `informe-detalle-catalogo.ts`.
  El histórico se **deriva de `audit_log`** (no hay tabla de historial) y por eso
  **no llega antes del 15-ago-2026**; ojo con la trampa de los dos
  `entity_type` (§12.4).
  **⚠️ «VISITAS» cuenta las CUMPLIDAS** (`result = VISITA_CUMPLIDA`), no las
  acordadas, y el pie dice cuántas se acordaron (16-oct). Lo mismo el embudo, la
  gráfica por día y la tabla de consolidadores; **`medirBrecha` es la excepción
  a propósito**, porque su oficio es mirar las acordadas.

## 8. Operaciones de datos ya hechas

- Fusionado: **Nora Bonilla** (consolidadora, `app_user`) ↔ **Noraima Coa Barrios**
  (persona/expediente). Nora tiene `highlevel_user_id = t8HuZDPMHztakrzlFlJQ`.
- Fusionado: **Carlos Andrés** (persona/expediente) ↔ **Carlos Zambrano** (cuenta
  consolidadora con 11 discípulos; `highlevel_user_id = 1ecXv5QNMEvAOnlb5nRC`).
  Sobrevive la cuenta de Zambrano con el expediente enganchado.
- Fusionado (7-sep-2026): **Emelin Parra** (ficha del 26-ago, con su cuenta,
  su contacto de HighLevel y 18 personas a cargo) ↔ **Emelin Parra Guerrón**
  (ficha creada el 5-sep por el formulario de liderazgo). Sobrevive la primera,
  con los datos que ella escribió (celular **+573116665492**, correo
  `emelindparra@gmail.com`, dirección, apellidos), la etapa **ENTRENAR** y el
  mentor **Juliana Facundo** que se decidieron el 7-sep, y los **9 hitos CON
  FECHA** (los 8 de la ficha nueva venían sin fecha: gana el dato más preciso).
  Su declaración de liderazgo, ya resuelta, quedó enganchada a la ficha real.
  **Ojo:** esos renglones se habían confirmado sobre la ficha duplicada, que no
  tenía cuenta, así que no habían aplicado ningún permiso; se comprobó que los
  permisos de su cuenta ya coincidían con lo decidido. El celular viejo
  **+573209724604 no quedó guardado** (0 llamadas en `call_log`; el nuevo tiene 7).
- Fusionados (7-sep-2026) **otros tres duplicados creados por el formulario de
  liderazgo el 5-sep**, con la regla del usuario: **mandan los datos de la
  última actualización**. Sobrevive siempre la ficha vieja (es la que tiene la
  CUENTA y el contacto de HighLevel):
  **Jairo Esquivel → Jairo Esquibel Narvaez** (MENTOR), **Lucero Artunduaga →
  Lucero Artunduaga Navia** (PASTOR) y **María José → María José Rojas Puentes**
  (LÍDER DE ALPHA). En los tres se tomaron apellidos, nacimiento, celular y
  dirección del 5-sep; las declaraciones quedaron enganchadas al expediente
  real; y el mentor asignado sobre el duplicado pasó a la ficha buena con el
  anterior cerrado (solo aplicaba a María José: Paola Viveros).
  **Dos reglas que hay que repetir en cualquier fusión futura:**
  1. **El hito REGISTRO NO se pisa con el del duplicado.** Su fecha sería la del
     día en que se creó el duplicado. A María José le habría cambiado su
     registro real de **2025-07-03** por el 5-sep-2026.
  2. **Un campo en blanco no borra lo que ya estaba** (`coalesce(nullif(...))`).
     Gracias a eso María José conservó su celular anterior como WhatsApp.
  Error cometido y corregido en el acto: actualicé apellidos pero no el nombre,
  y quedó «María Rojas Puentes» — le faltaba el «José», que vivía en
  `first_name`. **Al fusionar, revisar nombre Y apellidos, no solo apellidos.**
- Fusionado (10-sep-2026): **Yuli Perdomo** (ficha del 3-sep, con su CUENTA de
  MENTOR, su mentoría con Jairo Esquivel, su discípula Sandra Barón y sus 2
  cambios de fase hasta MULTIPLICAR) ↔ **Yuli Katherine Hernandez Perdomo**
  (ficha del 8-sep, creada por el formulario de liderazgo). Sobrevive la
  primera; quedó con el nombre completo, el correo `yhernandez17@udi.edu.co`,
  nacimiento 1993-03-10 y dirección que ella escribió el 8-sep.
  **⚠️ ESTE CASO INVIERTE DOS COSAS QUE PARECÍAN FIJAS:**
  1. **El contacto de HighLevel estaba en la ficha NUEVA, no en la vieja**
     (`vJzy5tRukmAn7gSq1rVF`, con 4 llamadas en `call_log`). En las 4 fusiones
     anteriores siempre venía con la ficha vieja. **Hay que mirarlo cada vez**,
     no darlo por sentado, o el CRM se queda apuntando a una ficha borrada.
  2. **Las fechas buenas de los hitos estaban en la ficha NUEVA.** La vieja
     tenía **los 12 hitos con fecha 2026-09-03**, que es el día en que se creó
     la ficha — o sea, la fecha de nada. La nueva traía las que ella misma
     declaró: escuela 2022-08, encuentro y bautismo 2022-10, servicio 2023-04,
     Casa de Fe 2023-08, Alpha 2026-06. **Se tomaron esas 6.**
     Se respetaron las dos reglas de siempre: **REGISTRO no se pisa** (queda
     3-sep, el real) y **FOCUS_DAY tampoco** (en la nueva venía sin fecha, y un
     blanco no borra).
  **⚠️ PENDIENTE DEL USUARIO — conflicto real, NO lo resolví yo:** el 10-sep
  «Administración Iglesia Vive» resolvió la declaración sobre la ficha
  duplicada y **DESCARTÓ el hito GRADUACIÓN**, pero la ficha vieja lo tiene
  marcado como conseguido (con la fecha falsa del 3-sep). Se **conservó** el
  hito: borrar un logro es destructivo y las dos decisiones son humanas. Hay
  que preguntarle si Yuli se graduó de la Escuela o no.
  **Y el mismo tropiezo de Emelin, otra vez:** esas 9 confirmaciones se
  aplicaron sobre la ficha duplicada, **que no tenía cuenta**, así que
  **ningún permiso llegó a aplicarse**. Su cuenta real quedó como estaba
  (MENTOR, activa, líder de Alpha y de Casa de Fe).
  Método: todo en **una sola transacción**, probada antes con `BEGIN … ROLLBACK`
  en la misma llamada. Verificado después: **1 sola ficha** con ese correo y ese
  celular, 12 hitos, 2 declaraciones, 1 contacto de CRM, 1 discípula.
- **Saray Barreiro (20-oct):** consolidadora puesta a mano en **Johanna
  Quintero Correa** porque **manda HighLevel** (decisión del usuario). Auditado
  con `origen: "highlevel"`, que es lo que impide devolver el eco al CRM.
  ⚠️ **Sigue SIN teléfono ni correo**, así que `/contacts/upsert` la rechaza y
  **no tiene enlace al CRM**: nada suyo sincroniza, y nadie puede llamarla.
  Su contacto en HighLevel existe (`syOqdckurzAbVfkJWkIv`), pero el webhook lo
  rechazó como duplicado de ella misma sin guardar el enlace.
- **Maricela Rojas (20-oct):** creada **a mano por SQL** porque su registro por
  el formulario **se lo absorbió la ficha de Celina Osorio Rojas**, que tiene
  el mismo teléfono (**312 3444054**). Decisión del usuario: **son dos personas
  distintas** — la evidencia es la llamada del 5-oct, donde quien contestó ese
  número **negó ser Celina**. Se imitaron las **8 escrituras** de
  `crearRegistroEnTransaccion` (incluido el **código de miembro**, que es fácil
  de olvidar) más el traslado del contacto `Kbxw0HrXPyU9i26i7ihc`, que era de
  ella y colgaba de Celina.
  ⚠️ **PENDIENTE DEL USUARIO:** ese teléfono sigue en **las dos** fichas, así
  que el próximo registro con él volverá a engancharse mal; y la Op72 de Celina
  sigue en **CONTACTADA por esa misma llamada**, así que puede que a Celina
  **nunca se la haya contactado**.
- **Cuatro contactos de HighLevel se llamaban «Santiago Viveros» (25-nov).**
  Dos de ellos tenían enganchadas las fichas de **Sara Vanesa García Muñoz**
  (`NprTghjGhn3E2orB9VzL`, 311 2171540) e **Isabella Torres**
  (`tGMGyomh4L2KIdSuvTVZ`, 320 4302630). **El usuario los corrigió a mano** en
  el CRM y quedaron con sus nombres; comprobado por la API después.
  ⚠️ **La parte que importa, porque puede repetirse: NACIERON BIEN Y LOS
  RENOMBRARON DESPUÉS.** No es una suposición — nuestro webhook lee **el mismo
  campo de nombre** que lleva el contacto, y las dos fichas se crearon el mismo
  día con el nombre correcto; si el formulario hubiera traído «Santiago
  Viveros», las fichas se llamarían así. Los dos contactos tienen **fecha de
  modificación 13-nov**, el mismo día, semanas después de crearse (18-sep y
  15-oct), y en nuestra auditoría de ese día **no hay ni una fila** tocándolos:
  el cambio se hizo **dentro de HighLevel**. **Si algo vuelve a renombrarlos, el
  arreglo no dura** — y no hay nada que avise.
  Quedan dos contactos más con ese nombre y **sin ficha**: 312 5675163
  («Primera Llamada», 21-oct, nació ya con ese nombre) y 317 3407878
  («Primera Llamada», 6-oct). Pueden ser otros números suyos; no se confirmó.
- **Borrado el grupo duplicado «Restaura2 - Julian & Claudia» (26-nov).** Eran
  **dos grupos de RESTAURADOS con la misma pareja, el mismo líder (Juan Felipe),
  el mismo martes a la 1:30 p. m. y la misma dirección escrita de dos formas**,
  separados solo por un guion en el nombre. Salió al medir una pregunta del
  usuario sobre choques de horario: barridos **todos** los grupos abiertos, era
  **el único caso** de un líder con dos grupos a la vez — y no era un choque,
  era un duplicado. Confirmado por él («es la misma pareja»).
  **Sobrevive el del 27-oct**, que tiene el pin del mapa y la dirección más
  completa; se fue el del 13-nov (`8a3bad23-54bc-4455-b2e4-91d5507acff5`).
  **Ninguno tenía miembros ni encargados**, así que no se tocó el expediente de
  nadie, y después del borrado quedan **0 líderes con dos grupos a la misma
  hora**.
  **Método, imitando a `borrarGrupo`:** la auditoría **antes** del `delete` y
  **en la misma sentencia** (un CTE de escritura, §12.8), con el nombre dentro
  —borrada la fila no queda ni su nombre (§12.6)— y `actor_id` **vacío a
  propósito**, porque nadie lo pulsó en la plataforma: va dicho con
  `origen: "correccion_manual"` y el motivo entero en el metadato.
- **NO fusionar (decisión del usuario, 7-sep):** **Luna Sandoval / Lina Mercedes
  Jovel** (`linitajovel@gmail.com`) y **Nini Guerrón / Dilan Cadena**
  (`ninijguerrons@gmail.com`) **son personas distintas que comparten correo** —
  se mantienen separadas. Igual **Miguel Ángel Linares / Anny Carolina Rivera**
  (`annyrivera021@gmail.com`). Son los 3 correos repetidos que quedan en la base
  y están bien así.
- Revisados/fusionados duplicados en toda la base (agosto 2026).
- Import masivo histórico de contactos hecho vía webhook (256 en ago-2026).

## 9. Pendientes / temas abiertos

- **⚠️ HYPERDRIVE: YA ESTÁ VIVO (12-oct-2026).** Lo que queda escrito aquí es
  **la configuración, para no volver a decidirla**:
  **id `67fbd6377dda4e9a81ad95471a6e4708`** · host
  `aws-0-ca-central-1.pooler.supabase.com` (**Session pooler**, puerto **5432**;
  la conexión directa no resuelve a IPv4 en el plan FREE) · usuario
  `postgres.cxtfftuexqmkktxumkfz` · **caché DESACTIVADA** · **Maximum
  connections 20**.
  **⚠️ Los dos valores del panel que vinieron MAL de fábrica y hay que volver a
  mirar si alguien recrea la configuración:**
  1. **«Enable caching» viene MARCADA** (Max Age 60 s · SWR 15 s). Con eso el
     equipo vería datos de hasta un minuto antes: registra una llamada, la
     tarjeta no se mueve, la registra otra vez — el fallo del 11-sep, y **no
     parecería caché, parecería que el sistema no guarda**. De Hyperdrive
     queremos **el pool, no la caché**.
  2. **«Maximum connections» viene en 60, y la base no da para eso.** Medido:
     `max_connections` = 60, menos 3 reservadas al superusuario, menos ~12 en
     uso por los servicios de Supabase → **~45 reales**. Y como va por el
     Session pooler, **cada conexión de Hyperdrive ocupa una conexión real de
     Postgres**. Pedir 60 es el camino al «max clients reached» (error 1102) por
     el que existe la regla de una conexión por petición (§7).
- **Lentitud**: con Hyperdrive puesto, el viaje a la base pasó de **236 a
  ~80 ms de mínimo y de 258 a ~100 ms de mediana** — unas **3 veces** más
  rápido (`docs/bitacora/2026-10.md`, 12-oct: lleva la advertencia de
  cómo medirlo sin engañarse).
  **Supabase sigue en FREE**, así que la palanca que queda es subirlo a Pro.
- **Bajar los viajes a la base de `/taller/mis`**, que sigue siendo la pantalla
  con más consultas: hace **cuatro viajes EN FILA** (`learnerPorToken`, luego
  `cargarMisTalleres`, `cargarMiPrematrimonial` y `resumenDelCuestionario`, que
  con `PrismaPg max:1` no corren en paralelo aunque vayan en un `Promise.all`).
  Se pueden bajar a dos. Se aplazó a propósito para medir Hyperdrive solo; **ya
  está medido, así que esto se puede hacer cuando se quiera**.
- **⚠️ EL RECORDATORIO DE CASAS DE FE NO HA MANDADO NADA TODAVÍA**: su primer
  disparo (22-oct, 7 p. m.) dejó `faith_house_reminder` **vacía**. Lo que falta
  por comprobar está **solo en el panel de Cloudflare**: que la variable del
  worker `recordatorio-casas-de-fe` se llame exactamente **`SECRETO`** (en una
  captura del 22-oct aparecía como `x-iglesia-webhook-se…`, que es el nombre de
  la **cabecera**, no de la variable) y, si está bien, el **código de respuesta
  en sus Logs**. Detalle entero en la bitácora del 23-oct.
- **⚠️ LO ÚNICO QUE BLOQUEA EL TEXTO DEL TALLER: ELEGIR `acceso_taller_casa_de_fe_v2`
  EN LA ACCIÓN DEL FLUJO** (pendiente del usuario, 26-nov). Está **APPROVED** en
  Meta. El mapeo son las mismas dos casillas: `{{1}}` → **Nombres** (el campo
  nuevo, no el First Name del CRM) · `{{2}}` → **Enlace de talleres**.
  ✅ **Los envíos YA funcionan** (`read` el 26-nov a las 00:13), así que esto no
  urge: lo que falta es el texto con género, no el canal.
  ⚠️ **CORREGIDO EL 27-NOV: aquí decía que re-elegir la plantilla vieja «no
  sirve, ya se intentó», y eso NO está probado.** El flujo del taller
  (`723021d1-4698-4863-bdb7-2f659ad2c48d`) tiene **`updatedAt` del 19-nov y
  `version 4`**, así que el cambio del 26-nov **nunca se guardó** — no hay copia
  que no se suelte, hay un formulario sin guardar (§12.6.4). **Así que el primer
  intento vuelve a ser el simple: abrir la acción, elegir la plantilla
  (`_v2`, que ya existe y está APPROVED), mapear, y GUARDAR Y PUBLICAR.**
  **Cómo lo compruebo yo, y ahora en dos pasos:** primero `GET /workflows/?
  locationId=…` — si `version` y `updatedAt` **no suben, no se guardó** y no hay
  nada que probar—; y si suben, disparar quitando y poniendo la etiqueta
  `casa-de-fe-taller` en su contacto (`jx5W5syCWeaImQ9N807k`) y leer la última
  línea del historial. ⚠️ **Ojo con esa huella: las DOS plantillas de Meta
  dicen hoy «Cuando termines un taller»** (edité la vieja el 19/25-nov), así que
  la frase solo distingue **la copia guardada en HighLevel** de las de Meta —
  «Cuando termines **uno**» = sigue la copia vieja.
- **✅ EL SALUDO DE MEDIO NOMBRE: ARREGLADO EN EL CÓDIGO** (26-nov). Eran **52
  de 538** contactos («¡Hola, Juan!» a Juan Felipe). El sistema escribe ahora
  `person.first_name` **entero** en el campo **«Nombres»** del CRM, y el `{{1}}`
  de la plantilla `_v2` se mapea ahí. **Queda vivo solo hasta que el flujo
  apunte a la `_v2`**: con la plantilla vieja el `{{1}}` sigue leyendo el First
  Name cortado.
- **⚠️ AMANDA SUAREZ CUELGA DEL CONTACTO DE «luz mery quesada», CON OTRO
  TELÉFONO** (24-nov): el de Amanda es `320 4207524` y el del contacto
  `318 7731064`. **No es el caso del teléfono compartido**: se engancharon por
  el correo de relleno **`notiene@gmail.com`** (§12.7), que el `upsert` casa por
  correo. Consecuencia: *luz mery*, una persona ajena, **recibe el enlace del
  taller de Amanda**. Pendiente de decidir: darle contacto propio y sacarle el
  correo de relleno.
- **✅ «PERMITIR REENTRADA» SÍ ESTÁ ENCENDIDA** (comprobado el 24-nov, y
  **contra mi propia sospecha**). El usuario dijo «no me llegó nada» del segundo
  envío de prueba y yo iba a darlo por apagada; el historial de WhatsApp del
  contacto en HighLevel dice otra cosa: **dos mensajes, 5:30 y 5:33 p. m., los
  dos marcados `read`**. Llegaron con 3 minutos de diferencia y el **texto
  idéntico**, así que en el chat se ven como el mismo mensaje repetido — por eso
  no se notó el segundo. **Un reenvío a la misma persona sí dispara.**
  ⚠️ **Y la lección de método: el historial de conversaciones del CRM SÍ se puede
  leer por la API**, y es la única forma de saber si un WhatsApp salió de verdad
  (`/conversations/search?contactId=…` y luego `/conversations/{id}/messages`,
  con `Version: 2021-04-15`). Es lo que lleva un año faltando para no tener que
  preguntarle al usuario por su bandeja.
- **✅ CERRADO EL 26-NOV: EL AVISO DE PETICIÓN FUNCIONA, Y ESTO DECÍA LO
  CONTRARIO.** El flujo no existía —no es que estuviera sin probar: en los 42
  flujos de la cuenta **no había ninguno** de petición/oración/aviso—. El
  usuario lo construyó y lo publicó el 26-nov, y el primer caso real entregó a
  los 15 en 5 segundos. Detalle entero en §6 y en la bitácora del 26-nov.
- **⚠️ LO ÚNICO QUE QUEDA DEL AVISO: REMAPEAR `{{1}}` → «Nombres»** en la acción
  del flujo «Aviso de petición · WhatsApp» (pendiente del usuario, 27-nov). El
  código ya escribe el campo; mientras el `{{1}}` siga en **Contact First Name**,
  8 de los 15 se saludan por la mitad y dos con «¡Hola, Pastores!» y «¡Hola,
  Pastor!». ⚠️ **Y esto NO es el caso del taller**: ahí falló añadir una
  **tercera** casilla a una copia de dos; aquí la casilla existe y solo cambia
  de qué campo se alimenta.
  **Cómo lo compruebo yo**: `GET /workflows/?locationId=…` da `version` y
  `updatedAt` —si no suben, no se guardó—, y después disparo quitando y
  poniendo la etiqueta `peticion-aviso` y leo el saludo en el historial.
- **⚠️ Y DOS FICHAS QUE SE ARREGLAN EN LA FICHA, NO EN EL CÓDIGO** (27-nov):
  `person.first_name` dice **«Pastores Alejandro & Cristina»** (la pareja
  dentro del nombre, el fallo de los 7 grupos del 21-sep otra vez) y **«Pastor
  Luis Alberto»** (el título dentro). Con el campo entero el saludo dirá eso
  tal cual. Y **Nora Bonilla** recibe «¡Hola, Noraima!», que es su nombre real
  de la fusión de §8 pero no como la llama nadie.
- **«Quiero iniciar un proceso» de alguien YA REGISTRADO no abre tarjeta**
  (13-nov): `pedirAcompanamiento` solo abre Operación 72 y reparte consolidador
  cuando la persona es **nueva** (devuelve `abrioProceso: false` si viene con
  `personId`). A los ya registrados les queda solo la marca en la petición. Por
  eso el correo dice «quiere iniciar un proceso» y no afirma que alguien lo
  atienda. El usuario todavía no ha dicho si lo quiere.
- **⚠️ El recordatorio de Casas de Fe saluda con medio nombre** (13-nov,
  comprobado en el código): `correo.ts:505` hace `nombreDePila(aviso.nombre)` y
  `aviso.nombre` sale de `u."full_name"` (`recordatorio-casas-de-fe.ts:119`), así
  que dice «Hola, Paola» a Paola Alejandra — el fallo de 7 de 17 líderes
  (§12.6). No ha hecho daño porque **ese recordatorio no ha mandado nada
  todavía**. Se arregla pasando `person.first_name` entero, como
  `taller-bienvenida.ts`.
- **En Alpha no se puede RETIRAR a nadie**: no existe la acción (solo
  `inscribir`), así que inscribir a la persona equivocada no se puede deshacer.
  Casa de Fe sí tiene `retirarDeCasaDeFe`. Apuntado el 23-oct; el usuario
  todavía no ha dicho si lo quiere.
- **El enlace de «Cerrar Casa de Fe» no lo ha pulsado nadie: 0 de 65 grupos.**
  Es un texto gris de 11,5 px en la cabecera de otra sección. Si cerrar importa,
  hay que subirlo a la tarjeta «ESTA CASA DE FE», al lado de borrar.
- **Registros de HighLevel**: si dejan de entrar, revisar que el workflow de
  registro esté activo y enviando; algunos llegan y se marcan «duplicado» (409).
- **Tabla huérfana `inbound_registration`** en Supabase: ya no está en el modelo
  de Prisma. No estorba; se puede borrar cuando el usuario lo autorice.

## 10. Reglas duras

- **Nunca** commitear secretos (tokens, contraseñas, `HIGHLEVEL_WEBHOOK_SECRET`,
  PIT de HighLevel, service role de Supabase). Solo referenciar dónde viven.
- **Nunca** poner identificadores de modelo en commits/PR/código.
- `BYPASS_AUTH_LOCAL`, si se usa para pruebas, **siempre** revertir.
- Probar el webhook del propio sistema con el secreto es legítimo (es su sistema).

## 11. Comandos útiles

- Typecheck: `npx tsc --noEmit` · Lint: `npx eslint <archivos>`
- Build Cloudflare local (verificación): `npm run cf:build`
- Validar deploy sin credenciales: `npx wrangler deploy --dry-run --outdir /tmp/x`

## 12. Reglas aprendidas (las trampas que ya costaron caro)

> Cada renglón de aquí **ya ocurrió** y está contado entero en la bitácora
> (§13). Esto es el resumen que debe estar **siempre cargado**: si una de estas
> se olvida, se repite el error — y varias no las ve `tsc`, ni `eslint`, ni el
> build.

### 12.1 Fechas y zonas horarias (siete trampas, todas reales)

- **Al PINTAR**: `momentoCorto` / `momentoLargo` para **marcas de tiempo**
  (llevan hora Colombia) y `diaCorto` / `diaLargo` para **fechas sueltas**
  (sin zona). **Cómo se decide sin pensarlo: si la columna lleva `@db.Date`, va
  con `dia…`; si no, con `momento…`.** Ponerle zona a una fecha suelta la corre
  **un día atrás**; no ponérsela a una marca real adelanta un día **todo lo de
  después de las 7 p. m.**
- **⚠️ Nunca `AT TIME ZONE 'America/Bogota'` a secas** sobre una columna
  `timestamp without time zone` del modelo: **SUMA 5 h** en vez de restarlas.
  Hay que anclar primero: `x AT TIME ZONE 'UTC' AT TIME ZONE 'America/Bogota'`.
- **⚠️ Pero `auth.users` y `app_migration.applied_at` son `timestamptz`**, y
  ahí basta **UN SOLO** `at time zone 'America/Bogota'`. Aplicarles el doble
  suma 5 h. **Cuando dos fechas de la misma base se contradicen (algo creado
  antes que su propia tabla), sospechar del TIPO de la columna antes que de los
  datos.**
- **Nunca `new Date(<lo que venga de un datetime-local>)`**: ese campo manda la
  hora **sin zona** y el servidor corre en UTC → cinco horas de menos. Se lee
  con **`momentoDesdeCampo`** y se pinta con **`momentoParaCampo`**: son un par,
  y la prueba que importa es la de **ida y vuelta**.
- **Para probar un rango a mano** contra esas columnas, escribir los límites
  como **instantes UTC** (`timestamp '2026-09-07 05:00:00'` = medianoche
  colombiana), **no** como texto con `-05:00` — Postgres descarta ese offset.
- **Las fechas civiles van como texto «AAAA-MM-DD» de punta a punta**, nunca
  como `Date`. Y una hora que se repite («los miércoles a las 7 p. m.») se
  guarda como **texto «HH:mm»**: no es un instante.
- En el `.ics`, la hora va con **`TZID` y su `VTIMEZONE`**, nunca en UTC.

### 12.2 Despliegue: cómo se sabe que algo está VIVO

- **Build y Deploy son dos etapas y fallan por separado.** El panel las muestra
  como *Building* y *Deploying* con su tiempo. Mirar **cuál de las dos está en
  rojo** antes de buscar la causa.
- **⚠️ Un build de rama en verde NO prueba que el de `main` vaya a pasar**: la
  rama **no ejecuta el Deploy command**. El mismo commit puede salir *Ready* en
  la rama y *Failed* en `main` — y esa discrepancia es **la pista** de que lo
  que falla es el despliegue, no el código.
- **«✅ Deployment successful» en un PR NO significa fusionado ni desplegado**:
  es el build de la **rama**, con su vista previa (que además apunta a la
  **base de datos real**).
- **Comprobar un merge, las dos mitades:**
  `git log --oneline origin/main..origin/<rama>` **vacío** y los **padres del
  merge** (`git log --format='%h %p'`) iguales a la **cabeza de la rama**. Si no,
  GitHub fusionó una cabeza vieja — **ha pasado CUATRO veces**.
- **⚠️ Tras un merge reciente, el primer `git fetch` puede traer una copia en
  CACHÉ** y hacer creer que `main` no se movió. Pasó el 14-oct: dije que el
  #116 no estaba fusionado y GitHub lo daba por `merged: true`. **Repetir el
  fetch antes de decirle a nadie que su merge no entró.**
- **La huella del despliegue**, según qué se tocó: si es trabajo de **servidor**,
  la **hoja de estilos** (nombre y bytes exactos); si es de **cliente**, el
  chunk de JS; si hay **ruta nueva**, pedirla.
- **⚠️ Una huella positiva necesita su CONTROL.** Un 200 solo dice «esto
  responde»; el par **200/404 sobre rutas hermanas** dice «responde PORQUE el
  código nuevo está». Y la huella del CSS **solo vale si se comprueba ANTES que
  el archivo nuevo NO existe (404) y que el viejo tiene OTRO tamaño** — si
  coinciden, no prueba nada (falso positivo del 3-oct).
- **Comparar nombres de paquete para demostrar que algo NO está desplegado da
  falsos negativos.** Sirve para probar que SÍ, no que no.
- **⚠️ UN CHUNK DE PÁGINA NO SIRVE COMO HUELLA, NI PARA SÍ NI PARA NO.**
  Pasó **dos veces** (#114 el 14-oct, #118 el 15-oct): el chunk que yo vigilaba
  daba **404 con el código demostrablemente vivo** — la segunda vez
  comprobado contra el usuario, que estaba viendo la pantalla nueva en su
  navegador mientras mi `curl` decía 404. Que 10 de 11 chunks de `/ingresar`
  coincidan con el build local **no valida un chunk concreto**: los de página
  se nombran distinto en Cloudflare.
- **⚠️ EL CSS SÍ VALE COMO HUELLA, PERO HAY QUE RECONSTRUIR JUSTO ANTES DE
  COMPARAR. La trampa es un `.open-next` VIEJO.** El 16-oct (#120) dije «no ha
  desplegado» porque producción servía 66 646 bytes y mi build local daba
  66 547, con otro hash. **Era falso, y la causa fui yo:** ese `.open-next` se
  había generado **antes de mi última edición** (el arreglo del `<dialog>`, que
  añadió `mx-0` y movió el CSS), así que el archivo que yo vigilaba
  correspondía a un código que nunca llegó a existir en `main`.
  **Comprobado después por `sha256`: el CSS de producción y el de mi build
  local son EL MISMO ARCHIVO, byte a byte.** El build de Cloudflare **sí**
  reproduce el local. Así que la regla es: **`npm run cf:build` y acto seguido
  comparar**; si entre el build y la comparación se editó algo, la huella no
  vale.
  Y el control honesto para saber si **hay** huella: si el CSS de tu build
  (ya reconstruido) **es idéntico** al de producción, ese trabajo **no cambia
  el CSS** y por esta vía no hay nada que comprobar — es el caso de un cambio
  de solo servidor, textos y lógica (#123).
- **✅ LA HUELLA QUE SÍ FUNCIONA: BUSCAR DENTRO DEL CSS DE PRODUCCIÓN UN LITERAL
  QUE SOLO PUEDA VENIR DEL CÓDIGO NUEVO.** No depende del hash ni del tamaño.
  La receta, con su control, en tres pasos:
  1. Elegir clases arbitrarias del trabajo nuevo (`max-h-[88vh]`,
     `rounded-t-[20px]`, `min-h-[180px]`…).
  2. **Comprobar con `git grep -- "<literal>" <commit-anterior> -- 'src/*'` que
     NO existían antes.** Sin este paso la prueba no vale: el 16-oct, de cinco
     literales, `w-[42px]` ya estaba en otra pantalla y había que descartarlo.
  3. Descargar el CSS que referencia el HTML y buscarlos dentro. Si están,
     **el código está vivo**.
  ⚠️ **Y NO SERVIRSE DE PATRONES QUE TAILWIND GENERA SIEMPRE**: `::backdrop`
  está en el *reset*, y los nombres de los tokens del `@theme`
  (`ambar-barra`, `verde-500`…) salen como variables **aunque nadie use la
  clase**. El 16-oct esos cuatro patrones dieron «1 y 1» y parecían confirmar;
  no probaban nada.
- **⚠️ PARA UNA PANTALLA INTERNA QUE NO PRODUCE NI UNA CLASE NUEVA sí que no
  hay huella posible desde fuera.** El middleware da 307 a todo sin sesión, así
  que no queda nada que pedir. **La prueba es pedirle al usuario que abra la
  pantalla** — y antes, comprobar en la base que esa persona cumple las
  condiciones para que la sección le salga, para que el «no la veo» signifique
  algo. Es lo que se hizo con el #118 y funcionó a la primera.
  **Pero si la pantalla trae clases nuevas, SÍ hay huella**: la de buscar el
  literal dentro del CSS, de arriba. Es el caso del #120.
- **⚠️ SI UN MERGE NO DESPLIEGA EN ~15 MINUTOS, NO ES EL CÓDIGO: PEDIRLE AL
  USUARIO QUE REFRESQUE «Deployments» Y LE DÉ `Retry build`.** Los builds de
  Cloudflare **se atascan en cola sin dar ninguna señal de error**: el 14-oct
  tres merges seguidos (#114, #115, #116) pasaron **~20 horas** sin desplegar
  nada, y el Retry lo resolvió **en dos minutos**. Antes de molestarle,
  descartar el repositorio con `wrangler deploy --dry-run` y una llamada a
  `getPlatformProxy()`, que es lo que ejecuta el Deploy command.
- **⚠️ NO HAY CRONS: EL WORKER QUE GENERA OPENNEXT SOLO EXPORTA `fetch`.**
  Comprobado en `.open-next/worker.js` (21-oct): `export default { async fetch(…)`
  y nada más. Un **Cron Trigger de Cloudflare se podría configurar y no tendría
  nada que lo atendiera**, y parchear el worker generado es frágil porque se
  rehace en cada build.
  **✅ Lo que SÍ funciona: un SEGUNDO worker de Cloudflare, suyo, que no hace más
  que llamar al webhook.** Veinte líneas con `scheduled` y los Cron Triggers
  puestos ahí. Es como se dispara el recordatorio de Casas de Fe
  (`recordatorio-casas-de-fe`, §4).
  ⚠️ **Y NO con un workflow de HighLevel, que es lo que decía aquí el 21-oct por
  la mañana y resultó FALSO: esa cuenta no tiene ningún activador por horario.**
  Se buscó `program`, `recurr`, `fech` y `hora` en la lista de activadores; lo
  único parecido, «Recordatorio de fecha personalizada», cuelga de una fecha del
  contacto, no de un reloj — no sirve para «todos los días a las 6». **Antes de
  dar por bueno un disparador en una herramienta ajena, buscarlo en SU lista**,
  no suponer que existe porque sería lo razonable.
  ⚠️ **Y el worker nuevo necesita SU PROPIO secreto, no el de siempre: Cloudflare
  no deja volver a leer un secreto ya guardado**, ni a su dueño. El valor de
  `HIGHLEVEL_WEBHOOK_SECRET` solo está escrito dentro de los pasos Webhook de
  los flujos de HighLevel, y buscarlo ahí costó una hora sin encontrarlo (el
  flujo de registro tiene cinco ramas y lo que parecían webhooks eran «Go To»).
  Salió más barato aceptar un segundo secreto en la ruta.
- **⚠️ UN DISPARADOR QUE VIVE EN OTRA PIEZA TIENE QUE DEJAR RASTRO DE LA
  RESPUESTA, NO DE QUE LO INTENTÓ.** El primer disparo del recordatorio de Casas
  de Fe (22-oct, 7 p. m.) no escribió **ni una fila**, y desde aquí las tres
  piezas comprobables salían bien: el worker del reloj daba **404** y se le pudo
  **leer el código** con el MCP de Cloudflare (`workers_get_worker_code`), la
  ruta daba **401** sin secreto, y la casa del viernes a las 7:00 cumplía la
  condición. **El fallo estaba en el apretón de manos entre los dos**, y la única
  pieza que lo dice —el `console.log` del worker, con el código de respuesta— no
  se puede leer desde aquí: hay que pedírsela al usuario. Dos cosas que ayudan:
  **un 401 y no un 503 ya prueba que al menos un secreto está puesto** en el
  worker principal (sin ninguno la ruta devuelve 503), y **si la base cierra el
  caso, no se le pide al usuario la prueba que solo él puede ver** — si el envío
  hubiera salido habría filas, así que preguntarle por su bandeja sobra.
- **La migración corre al EMPEZAR el build; el worker se activa al terminarlo.**
  A los 2 minutos del merge la base puede estar migrada y la ruta todavía no
  existir. No diagnosticar con una sola de las dos señales.
- Verificar si un deploy está vivo, sin panel: `POST .../api/integraciones/
  highlevel/llamada` → **401** = desplegado · **307** = aún no.

### 12.3 Migraciones

- **Toda migración debe poder repetirse sin romper** (`IF NOT EXISTS`,
  `ADD COLUMN IF NOT EXISTS`, guardas en los `DELETE`/`UPDATE`). Si no, el
  siguiente build falla y **el sitio se queda sin desplegar**.
- **Probarla antes, siempre.** Dos formas, y la segunda es mejor: `BEGIN … ;
  ROLLBACK;` **en la misma llamada** (nunca confiar en que el conector lo
  deshaga), o el **clúster Postgres 16 de usar y tirar** del contenedor
  (`/usr/lib/postgresql/16/bin`), que **sí permite repetir la migración**.
  `initdb` **no corre como root** (`su -s /bin/bash nobody`) y el clúster tiene
  que vivir **fuera** del scratchpad (es `root 700`).
- **⚠️ Probarla NO garantiza el despliegue.** Comprueba el SQL, no que la tabla
  esté libre. **Una migración que toca una tabla caliente (`app_user`,
  `person`, `learner_profile`) se fusiona DE NOCHE**: un `ALTER TABLE` pide
  candado exclusivo y a las 3 de la tarde muere esperando.
- **Si una migración falla, el error vive ÚNICAMENTE en el log del build de
  Cloudflare.** En Postgres no queda nada: comprobado, 63 filas y las 63 son
  puntos de control. No perder tiempo buscándolo en Supabase.
- `ALTER TYPE … ADD VALUE` **sí** corre dentro de la transacción, mientras el
  valor **no se USE** en ella.
- **⚠️ UN GUARDA DEL TIPO «solo si nadie lo ha usado todavía» CONVIERTE LA
  MIGRACIÓN EN UN NO-OP PERMANENTE Y SILENCIOSO.** Se registra como aplicada y
  no se reintenta nunca, así que si la condición falla entre el merge y el
  despliegue, el cambio no entra y **nadie se entera**. Si lo que protege es
  recuperable (texto que deja de pintarse, no de existir), va **incondicional**
  y se comprueba después.
- **⚠️ En un `UPDATE … FROM`, el `WHERE` que acota la fila es lo único que
  impide tocar las hermanas.** La 10 del taller 3 y la 10 del taller 2 son dos
  filas con el mismo `number`: sin `t.number = 3` se cambian las dos. **Probarlo
  con una fila hermana en la tabla**, no solo con la que se quiere cambiar.
- **⚠️ Un `ON DELETE SET NULL` puede volver IMBORRABLE la fila referenciada si
  un CHECK prohíbe el estado que deja.** Pasó el 13-oct: un CHECK simétrico
  («o están la fecha y el autor, o ninguno») hacía que **ninguna cuenta que
  hubiera marcado una petición se pudiera borrar** — y el error no mencionaba
  nada de oración. **Al escribir un CHECK sobre una columna con SET NULL,
  probar SIEMPRE borrando la fila referenciada.**
- Si `app_migration` no existe, el script **nunca arrancó** (la crea en su
  primera instrucción).

### 12.4 Código: lo que el compilador NO ve

- **⚠️ Un archivo `"use server"` solo puede exportar funciones `async`.** Una
  constante ahí **tumba la página entera en ejecución**, con `tsc`, `eslint` y
  `cf:build` **los tres en verde**. Hay un guardián:
  `src/lib/use-server.test.ts`. Las listas y mapas que toque el navegador van
  al **catálogo** (`op72.ts`, `*-catalogo.ts`).
- **`tsc --noEmit` NO basta: hay que correr `npm run cf:build`.** Ha cazado
  errores de tipos en pruebas y, sobre todo, módulos de servidor (`pg`, `dns`,
  `net`) colándose en el paquete del navegador.
- **⚠️ Al volver `async` una función que ya se usaba como condición, revisar A
  MANO cada `if (!fn(...))`.** `!promesa` es **siempre `false`**: el guardia
  deja de bloquear y `tsc` solo avisa donde hay una asignación tipada. Es un
  fallo de **seguridad**, no de estilo.
- **Toda acción de servidor que muta y deja al usuario en la misma pantalla
  necesita `router.refresh()`.** `revalidatePath` limpia la caché del servidor
  pero **no repinta** lo que el navegador ya tiene — el usuario cree que no se
  guardó y lo hace dos veces.
- **`npm install` se lleva el cliente de Prisma** (`node_modules/@iglesia/
  prisma-client`) y aparecen 20 «Cannot find module» sin relación. Se arregla
  con **`npx prisma generate`**.
- **Los id de este esquema son `text`, no `uuid`.** Un `::uuid` en SQL crudo
  revienta solo al ejecutarlo.
- **Un `as unknown as` casi siempre está tapando un modelo mal hecho.**
- En `$queryRaw`: ni backticks ni `${...}` dentro de los comentarios `--`.
  `IN (${ids.join(",")})` se parametriza como **un solo valor** y no filtra
  nada — usar el ORM o `Prisma.join`.
- **PBKDF2 en Workers: tope de 100 000 iteraciones por llamada.** Más, lanza en
  ejecución. Se encadenan rondas.
- **Añadir una columna son TRES archivos, no uno**: el `select` de la página y
  los dos `select` del lib. `tsc` no ve las selecciones de Prisma por sí solo.
- **⚠️ Al contar algo por `action`, buscar TODAS las acciones que lo producen.**
  Dar de baja se audita con **dos** acciones distintas según de dónde se haga:
  `operacion72.dado_de_baja` (tablero) y `administracion.dado_de_baja`
  (Administración). El 16-oct, de 8 bajas de una semana **una entró por la
  segunda**: contar solo la primera daba 7 y **nada lo habría delatado**. El
  catálogo de `audit.ts` es la lista a leer entera, no la acción que primero
  aparece en el `grep`.
- **⚠️ En una cadena derivada, la regla que atrapa un caso especial tiene que ir
  ANTES de la que decide por posición.** `grupoDelSalto` ordena los saltos por
  su puesto en el recorrido, y `BAJA` va la última de todas: sin el `if` que la
  atrapa primero, **una baja desde cualquier columna se cuenta como AVANCE** y
  el informe dice que progresaron 211 personas que se perdieron. El orden de
  los `if` no es estilo, es el significado.
- **⚠️ Un hueco en una cadena derivada no da error: da un salto que parece otra
  cosa.** Antes de meter la baja en la cadena de Operación 72, quien salía por
  una baja y volvía (`regresa_tras_baja`) dejaba el rastro «misma lista, dos
  veces seguidas» — idéntico a «se le volvió a llamar y sigue ahí». Se contaba
  como un giro en el sitio en vez de como la entrada que era.
- **⚠️ Para reconstruir una historia desde `audit_log`, unificar PRIMERO por la
  entidad de negocio.** Las acciones de Operación 72 se auditan con **dos
  `entity_type` distintos** —unas con `operation72` (el id de la tarjeta) y
  otras con `learner_profile` (el id del expediente)— y **`operacion72.entregada`
  está PARTIDA entre los dos** (89 filas y 23). Agrupar por `entity_id` a secas
  rompe cualquier `LAG`: el 16-oct eso dejaba **80 de 136 movimientos «sin
  origen conocido»** y la pantalla se veía perfectamente normal. Se arregla con
  `COALESCE(o.learner_id, a.entity_id)` antes de ordenar. **Un histórico mal
  reconstruido no falla: miente.**

### 12.5 Rendimiento

- **Con `PrismaPg max: 1` las consultas se SERIALIZAN**, aunque vayan en un
  `Promise.all`: cada viaje de más es una latencia de más. Juntar en un
  `$transaction` o en una sola consulta.
- **⚠️ Antes de dar por buena una pantalla de gráficas, DIBUJARLA con los
  números de verdad.** Los seis paneles del diseño sumaban 286 movimientos
  contra los 480 de la línea de arriba: **el 40 % no aparecía en ninguno**, y
  eso no se ve leyendo el código. Se arregló añadiendo el panel que faltaba
  (`Iniciada → Visita pendiente`, 56). La receta: un script que llame a **las
  funciones reales de dibujo** con datos medidos y escupa un HTML.
- **⚠️ Para comparar latencias: 20-25 muestras y mirar el CONTROL de cada
  tanda.** Un mínimo de 5 muestras es ruido, no una medida (llegó a dar «~0 ms»
  y «−450 ms»). Si el control se movió, **la tanda no vale**.
- **⚠️ Antes de usar una ruta como medidor, comprobar EN EL CÓDIGO que de
  verdad llega a la base.** `/taller/mis` sin cookie no consulta nada: medirla
  es medir el arranque del worker.
- El truco que funciona: **un par de rutas hermanas que devuelven el mismo
  404**, una tocando la base y otra no. **La resta es el viaje a la base,
  aislado.**
- **⚠️ UN ABANICO DE N PETICIONES EN PARALELO A UN SERVICIO AJENO CHOCA CON SU
  LÍMITE POR SEGUNDO, Y FALLA SOLO EN PRODUCCIÓN.** El aviso de petición mandaba
  16 correos con un `Promise.all` de 16 `fetch`; Resend admite **10 por
  segundo** y rechazó **6 con un 429**. En pruebas nunca salió: con un
  destinatario no hay abanico. **Antes de abrir en paralelo contra una API
  ajena, mirar su límite y mandar en lote si lo tiene** — el de Resend
  (`/emails/batch`, hasta 100) **cuenta como UNA sola petición**, así que el
  problema desaparece en vez de aliviarse con pausas.
  ⚠️ **Y el lote trae su propio riesgo: los resultados vuelven como una lista y
  hay que casarlos por índice.** Casarlos mal **dice que le llegó a quien no le
  llegó**, que es peor que el fallo original. El reparto va en una función
  aparte, con pruebas, y el contrato escrito en los dos lados — incluido qué
  pasa con los que no tienen dirección y por tanto no viajan en el lote.
- **⚠️ Una consulta que vale para el informe puede no valer para una pantalla
  que se abre todo el día.** La cadena de `audit_log` del informe recorre la
  tabla entera: 115 ms y subiendo para siempre. Para el tablero se reescribió
  en dos pasos —**quiénes se movieron** por el índice `created_at`, y luego
  **su historia** por `(entity_type, entity_id)`— y bajó a **21 ms sin ningún
  recorrido de tabla**, con un coste que depende de la semana y no del
  historial. **Antes de reusar una consulta, mirar cuántas veces al día se va
  a ejecutar y con qué `EXPLAIN (ANALYZE)`.**

### 12.6 Producto y permisos

- **Lo que no abre, NO se enseña como enlace** — y al derecho: **si se enseña,
  tiene que funcionar.** Un botón que siempre va a fallar es peor que no
  enseñarlo.
- **El guardia va en la PÁGINA y en la ACCIÓN, no solo en el menú.** Esconder
  la pestaña y dejar la dirección abierta es cosmético.
- **Una pestaña dentro de una vista hereda el permiso de la vista** (y así no
  hay que crear nada en el configurador) — **pero si esa vista la ven más roles
  de la cuenta, hay que repetir el guardia** en cada página y en cada acción, y
  **pintar la pestaña solo a quien pasa la segunda comprobación**.
- **Lo que es secreto NO SALE del servidor**: el código de miembro, el token del
  calendario, la respuesta correcta de un cuestionario. Mandarlo y no pintarlo
  es inútil — se ve con el inspector.
- **Las credenciales no se escriben en la auditoría.**
- **Las revisiones y los intentos SE APILAN, NO SE PISAN**: cuántas veces se le
  devolvió algo a alguien es la señal de que algo no va bien.
- **Un estado que se puede DERIVAR no se guarda** (si no, un reenvío se queda
  «devuelto» para siempre).
- **Un aviso que sale siempre se deja de leer.** Solo cuando hay algo que hacer.
- **⚠️ PROMETER Y HACER SON DOS HECHOS DISTINTOS: UN INDICADOR QUE LOS SUMA
  MIENTE.** El recuadro «VISITAS» del informe contaba las acordadas junto con
  las cumplidas e **inflaba casi cuatro veces** (43 en un mes cuando se habían
  cumplido 11; 16-oct-2026). La causa: **las dos se guardan como
  `type = VISITA`** y solo las separa `result` (`VISITA_CUMPLIDA` /
  `VISITA_ACORDADA` en `op72.ts`, con `esVisitaCumplida()`). Tres cosas que
  hay que repetir en cualquier indicador parecido:
  1. **Buscar TODOS los sitios que lo cuentan**, no solo el recuadro. Eran
     cinco, y arreglar uno habría dejado el informe contradiciéndose.
  2. **Si un sitio ya filtraba bien, es un descuido, no una decisión** — aquí
     `medirBrecha` filtraba por `'Visita agendada'` desde el primer día.
  3. **La cifra grande es el hecho; la promesa va en el pie**, como el «con
     formulario» de llamadas. La diferencia entre las dos es lo que hay que
     vigilar, así que no se tira: se enseña debajo.
  Y lo anulado no se cuenta en ninguna de las dos.
- **⚠️ UN «OTROS» GRANDE NO ES UN RESUMEN, ES UN ESCONDITE — Y DOS CIFRAS
  PARECIDAS EN LA MISMA PANTALLA SE LEEN COMO LA MISMA.** En el histórico, los
  movimientos que no cabían en ningún panel eran **141 de 508 (el 28 %)** y se
  decían en una frase que no se podía abrir; encima, el aviso de arriba hablaba
  de **139** «sin origen conocido» y el pie de **141** «fuera de carril»: nadie
  iba a suponer que son grupos distintos que **solo comparten 96**. Separados,
  aparecen **45 saltos reales del equipo** que la suma tapaba. **Si un «otros»
  pasa de una décima parte del total, hay que desglosarlo y hacerlo abrible; y
  si dos números de la misma pantalla casi coinciden sin ser lo mismo, uno de
  los dos está mal nombrado.**
- **⚠️ Y AL DESGLOSAR UN «OTROS», EL RÓTULO DEL GRUPO NUEVO ES UNA AFIRMACIÓN:
  HAY QUE COMPROBARLA.** El mismo día, al partir los 142 del histórico, llamé
  al grupo «se saltaron un paso» — y **31 de sus 46 son el atajo «ya lleva
  proceso»**, que se salta la visita **a propósito** (los tres pares hacia
  «Lista para entrega», 31 de 31 por `pasa_a_entrega_por_proceso_previo`). El
  rótulo acusaba al equipo de un descuido en dos tercios de los casos: la misma
  trampa que estaba arreglando, un nivel más abajo. **Antes de nombrar un
  grupo, mirar QUÉ ACCIÓN produjo sus filas**, no solo de dónde a dónde van. Y
  si el grupo mezcla causas que el dato no separa, el rótulo nombra **el hecho**
  y el pie dice las causas **avisando que no las distingue** — partirlo en un
  grupo más solo vale si su número puede cuadrar con su propia lista.
- **⚠️ «A QUIÉN SE LE AVISA» NO ES «QUIÉN PUEDE VER»: SON DOS LISTAS, Y
  CONFUNDIRLAS CAMBIA PERMISOS QUE NADIE PIDIÓ.** El 13-nov el usuario pidió
  incluir a tres mentores «en la lista de los pastores para que el sistema
  también los notifique», y yo arranqué midiendo qué **vistas** tiene un PASTOR
  para dárselas. Me paró: «No quiero cambiar los permisos, me parecen que están
  bien.» Un aviso es una lista de destinatarios; una vista es una llave. La
  solución fue una columna propia (`receives_prayer_alerts`) que **no abre ni
  cierra ninguna pantalla** — y **no derivarla del rol**, porque la mesa
  ministerial no coincide con el rol y derivarla habría obligado a hacer
  pastores a tres mentores solo para que les llegara un correo.
- **⚠️ AL CAMBIARLE EL ROL A ALGUIEN, MIRAR SUS EXCEPCIONES POR CUENTA: EL ROL
  NUEVO NO LAS BORRA, Y LE GANAN.** Nora pasó a ADMIN y arrastró cinco
  excepciones de cuando era CONSOLIDADOR; una tenía `bajas = false`, así que
  **era administradora y no podía ver «Dados de baja»** mientras Nini y Laura
  sí. Las otras cuatro no hacían nada (el rol ya le daba esas vistas), que es
  justo lo que hace difícil ver la que sí importa. Son invisibles desde la
  pantalla de la persona: se ven en `view_user_access`, y la diferencia se mide
  **corriendo `vistasHabilitadas()`** con sus datos contra un perfil del mismo
  rol sin excepciones. Dio 13 contra 14.
- **⚠️ UN TEXTO QUE HABLA DE UNA PERSONA CUYO GÉNERO NO SABES NO DEBE
  SUPONERLO — Y ESO NO SE VE LEYENDO EL CÓDIGO, SE VE DIBUJÁNDOLO.** El aviso
  de una petición decía «Esto pide que alguien **la** llame, no solo que oremos
  **por ella**» y «para que quien la acompañe pueda buscar**la**». El primer
  caso real dibujado fue **Juan Felipe**. Y en una petición **reservada** el
  género **no se puede saber sin destapar quién es**, así que no hay dato que
  consultar: la salida es **escribir la frase de manera que no haga falta**
  («que alguien llame», «que el equipo pueda buscar a la persona»). Es la misma
  familia que el artículo de «asignen un» — el castellano mete el género en
  sitios donde el dato no está, y las dos salieron al **imprimir las frases
  generadas**, nunca leyendo el código.
- **⚠️ UN DATO QUE EL SISTEMA ESCRIBE PARA OTRA HERRAMIENTA NO ESTÁ LLEGANDO A
  NADIE HASTA QUE SE COMPRUEBE QUE ALGUIEN LO LEE — Y NO SE VE EN EL CÓDIGO, SE
  VE MIRANDO EL REGISTRO DE VERDAD.** El sistema escribía desde el 30-oct el
  campo «Confirmacion de casa de fe» con el mensaje entero (la casa, el día, la
  hora, la dirección, quién la lleva y qué llevar, en una línea) y **la
  plantilla de Meta no lo leía**: solo tenía el nombre y el enlace. Veinte días
  escribiendo un texto que moría en el CRM, con las pruebas en verde, la
  auditoría diciendo `acceso_enviado` y el código perfectamente correcto por su
  lado. **Lo delató abrir el contacto del usuario en HighLevel y encontrar
  dentro el texto de la prueba del día anterior, intacto.** Dos cosas que
  repetir: **la escritura y la lectura son dos hechos, y el nuestro es solo el
  primero** —igual que poner la etiqueta no es mandar el WhatsApp (§6)—, y
  **cuando el que lee está en otra herramienta, la única comprobación es ir a
  mirar el valor donde quedó**. El coste de no mirarlo se mide en a quién le
  faltaba: de 21 miembros, **los 21 tienen celular y solo 11 tienen correo**, así
  que la mitad del grupo recibió un enlace sin saber cuándo ni dónde
  presentarse.
- **⚠️ UNA AFIRMACIÓN DE ESTA MEMORIA SOBRE UN SISTEMA AJENO CADUCA SIN AVISAR,
  Y SE SIGUE LEYENDO COMO VERDAD.** §6 llevaba **un mes** diciendo que el
  WhatsApp del acceso al taller «nunca ha funcionado» porque su plantilla estaba
  rechazada. El 19-nov, al poder leer por fin la API de Meta: **las 76 plantillas
  de la cuenta están aprobadas** y `codigo_ingreso_escuela` ni existe — alguien
  la rehízo siguiendo la receta del 22-oct y nadie lo apuntó. Un mes de
  decisiones tomadas sobre un hecho falso. **Lo que describe el estado de otra
  herramienta —una plantilla aprobada, un flujo activo, un permiso concedido— es
  una FOTO con fecha, no una regla**, y hay que escribirla con la fecha dentro y
  volver a mirarla antes de apoyarse en ella. Las reglas de este archivo
  envejecen bien; los estados ajenos, no.
- **⚠️ UN ENVÍO CUYA ÚLTIMA MILLA LA HACE OTRO SISTEMA NO ESTÁ HECHO HASTA QUE
  ESE SISTEMA LO CONFIRME — Y SI NO, FALLA EN SILENCIO DURANTE SEMANAS.** El
  WhatsApp del acceso al taller llevaba **56 envíos y tres semanas sin mandar
  nada**: el sistema escribía los campos y movía la etiqueta, la auditoría decía
  `casa_de_fe.acceso_enviado`, y la plantilla de Meta estaba **Rechazada**. Todo
  lo que nosotros controlamos salió perfecto; lo que no controlamos no pasó. El
  nombre de la acción (`acceso_enviado`) **afirmaba un hecho que no era nuestro**.
  Tres cosas que hay que repetir:
  1. **Auditar lo que de verdad hicimos**, no lo que esperamos que pase después:
     «se puso la etiqueta» es cierto; «se envió» no lo sabemos.
  2. **Antes de dar por vivo un canal ajeno, mandarse UNO a sí mismo** y mirarlo
     llegar. Es la única prueba, y cuesta dos minutos.
  3. **Si el canal no puede confirmar, decirlo en la pantalla** en vez de dejar
     que el silencio parezca éxito.
- **⚠️ UNA HERRAMIENTA AJENA PUEDE GUARDAR SU PROPIA COPIA DE LO QUE TÚ
  CAMBIASTE, Y ENTONCES TU CAMBIO ROMPE LO QUE FUNCIONABA SIN ARREGLAR NADA.**
  El 19-nov edité la plantilla de Meta para que tuviera tres variables en vez de
  dos. Meta la aprobó, el usuario remapeó el flujo de HighLevel, **y todos los
  envíos empezaron a fallar**. La causa: **la acción de WhatsApp del flujo tiene
  su propia copia de la plantilla**, con sus dos casillas, y remapear sobre ella
  no añade la tercera — así que el flujo mandaba dos valores para una plantilla
  de tres y Meta rechazaba cada envío **sin que HighLevel dijera nada**.
  Tres cosas que repetir:
  1. **Al cambiar la FORMA de algo que otra herramienta consume —el número de
     variables, el nombre de un campo, el orden— no basta con que la herramienta
     lo lea: hay que comprobar que lo ha vuelto a leer.** Aquí se refresca
     volviendo a elegir la plantilla en el desplegable de la acción.
  2. **El antes y el después sobre el MISMO sujeto es lo que lo demuestra**: el
     mismo número que salió `read` con 2 variables y 2 mapeadas salió `failed`
     con 3 y 2. Sin ese par, «falló» no distingue mi cambio de un número que no
     tiene WhatsApp — que es justo el error que casi cometí con otro contacto.
  3. **Cuando el camino limpio depende de que otro refresque su copia, el camino
     sucio puede ser el correcto.** La salida fue volver a dos variables y meter
     el mensaje entero en el campo que el flujo ya tenía mapeado: el nombre del
     campo queda mintiendo, pero **no depende de nadie** y funciona desde el
     primer envío. Eso se escribe en el código y en la memoria, no se deja para
     que alguien lo descubra.
  4. **⚠️ Y SI EL CAMBIO NO APARECE, LA PRIMERA SOSPECHA ES QUE NO SE GUARDÓ —
     NO QUE LA OTRA HERRAMIENTA LO CACHEÓ. ESTA LA FALLÉ YO, Y DOS VECES
     SEGUIDAS.** El 26-nov el usuario re-eligió la plantilla en la acción, el
     mensaje siguió llegando con el cuerpo original, y yo escribí en esta
     memoria que «volver a elegirla no refresca nada» y que por eso hacía falta
     un nombre nuevo. **El 27-nov la API lo desmontó: ese flujo tiene
     `updatedAt` del 19-nov y `version 4`, así que el cambio NUNCA SE GUARDÓ.**
     No había caché que invalidar: había un formulario sin guardar.
     **Tres cosas que repetir:**
     - **Antes de explicar el comportamiento de otra herramienta con una teoría,
       buscar el dato que dice si tu cambio llegó a existir.** Casi siempre lo
       hay: una fecha de modificación, un número de versión, un contador. Aquí
       era `GET /workflows/` y estaba a una llamada de distancia.
     - **Una teoría que encaja con los síntomas no es una causa.** «Guarda su
       propia copia» explicaba el síntoma perfectamente **y era innecesaria**, y
       encima me llevó a construir un `_v2` y a dar un consejo equivocado.
     - **Cuando un caché ajeno de verdad no se puede invalidar, se le cambia la
       llave** (un nombre nuevo): sigue siendo la salida buena, pero es el
       **segundo** paso, no el primero.
  5. **Y el marco ajeno limita lo que se puede decir, no solo cómo se ve.** El
     cuerpo viejo trae su propio saludo y su propia frase «Ya quedaste en tu
     Casa de Fe» **sin género** — que era justo lo que había que cambiar. Dentro
     de él, por mucho que yo rellene la variable, el «inscrita» **no cabe**.
     **Antes de prometer un texto, comprobar qué parte del texto es tuya.**
- **⚠️ Y ANTES DE ESCRIBIR UN MENSAJE PARA UN CANAL AJENO, MIRAR QUÉ FORMATO
  ADMITE ESE CANAL.** El recordatorio se diseñó entero —mockup aprobado, código,
  pruebas— dando por hecho que se podía mandar texto libre por WhatsApp. **No se
  puede:** solo plantillas aprobadas, y el valor de una variable no admite ni un
  salto de línea (§6). Rehacerlo fue barato porque el texto estaba en una sola
  función del catálogo; haberlo mirado antes habría sido gratis.
- **⚠️ EL NOMBRE DE PILA NO ES LA PRIMERA PALABRA DEL NOMBRE COMPLETO.** Cortar
  por el primer espacio se equivoca en **7 de los 17 líderes** (22-oct): «Paola
  Alejandra» sale «Paola», «Juan Felipe» sale «Juan», «Harold Mauricio» sale
  «Harold», «Yuli Katherine» sale «Yuli». En Colombia los dos nombres **son** el
  nombre, y llamar a alguien por la mitad se nota. El dato bueno está en
  `person.first_name`, que guarda los NOMBRES; `app_user.full_name` no se puede
  partir. ⚠️ **Y el patrón bueno es NO llamar a `nombreDePila()`, que corta por
  el primer espacio: se pasa `person.first_name` ENTERO**, como hace
  `taller-bienvenida.ts`. Por eso los parámetros se llaman `nombres` y no
  `nombre` — el nombre del parámetro dice de dónde sale el dato, y con `nombre`
  cualquiera le mete el completo. ⚠️ **El recordatorio de Casas de Fe tiene este
  fallo VIVO** (`correo.ts:505` sobre `full_name`): saluda «Hola, Paola» a Paola
  Alejandra. No ha hecho daño porque ese recordatorio no ha mandado nada. ⚠️ Y ojo con lo que hay dentro: la ficha de Alejandro Facundo tiene
  «Pastores Alejandro & Cristina» ahí, así que es la pareja metida en el nombre
  otra vez (21-sep) — eso se arregla en la ficha, no en el código.
- **⚠️ UN GUARDA QUE PARECE PRUDENTE PUEDE RECHAZAR JUSTO EL CASO QUE EXISTE
  PARA ATENDER — Y LO QUE PROTEGE DE VERDAD ES DECIR QUÉ PASA, NO IMPEDIRLO.**
  Al dar la opción de borrar un grupo creado por error, lo obvio era «solo si
  está vacío». La medida lo tumbó por las dos puntas: **vacío no significa
  error** (15 de 59 casas sin nadie inscrito, y 14 son casas reales con día,
  hora, dirección y líder), **y la única que claramente era una prueba tenía un
  miembro dentro**. El guarda habría bloqueado la única que había que borrar y
  habría dejado pasar la duda sobre las otras 14. Lo que se puso en su sitio:
  **la ventana dice exactamente qué desaparece y qué NO**, y pide **escribir el
  nombre** —aplanado, sin tildes ni espacios de más, porque los nombres los
  teclea el equipo—. Tres cosas que repetir en cualquier acción destructiva:
  1. **Antes de poner la condición, contar cuántas filas de verdad cumplen y
     cuántas de esas son el caso que se quiere atrapar.** Si no coinciden, la
     condición está midiendo otra cosa.
  2. **La mitad que quita el miedo es «qué NO se toca», y hay que leerla en las
     claves ajenas, no suponerla.** Aquí: solo hay CASCADE desde los miembros y
     los encargados; el taller, el código y el enlace cuelgan del aprendiz, y el
     Focus Day está además como hito. Sin esa mitad escrita, nadie pulsa.
  3. **Y hay consecuencias que no se ven en el esquema**: el permiso de revisar
     el taller se lo da al líder la **pertenencia al grupo**, así que borrar la
     casa se lo quita. Buscar en el CÓDIGO quién depende de la fila, no solo en
     las claves ajenas.
- **⚠️ Y LA AUDITORÍA DE UN BORRADO SE ESCRIBE ANTES DEL `delete`, CON LOS
  NOMBRES DENTRO.** Borrada la fila no queda ni su nombre: `audit_log` es el
  único rastro y su `entity_id` apunta a algo que ya no existe (sobrevive porque
  no hay clave ajena). Por lo mismo, **el `case` de «Actividad del día» tiene
  que leer el nombre del METADATO**, no del mapa de nombres — ese mapa ya no lo
  tiene, y la línea saldría como «borró una Casa de Fe» sin decir cuál.
- **⚠️ CUANDO UNA REGLA DE NEGOCIO CHOCA CON LOS REQUISITOS QUE YA PIDE EL
  SISTEMA, ESO ES LA PREGUNTA — NO UN DETALLE DE IMPLEMENTACIÓN.** El 27-oct el
  usuario dictó que estar en una Casa de Fe o un Alfa **es** estar en
  Fortalecer. Pero salir de GANAR exigía mentor asignado y **22 de las 55
  personas afectadas no lo tenían**, y llegar a Entrenar exigía bautismo,
  Encuentro y los 12 temas, así que 7 fichas darían un **salto de dos etapas**
  que el botón de la ficha no permite ni a un pastor. Aplicar la regla sin
  preguntar habría cambiado en silencio lo que significa la etapa: de aprobación
  pastoral a reflejo de dónde está la persona. **Medir a quién deja fuera el
  requisito ES la forma de plantear la pregunta**, y con el número delante se
  responde en un toque.
- **⚠️ Y ANTES DE ADVERTIR DE UN DAÑO, COMPROBAR EN EL CÓDIGO QUE EL DAÑO
  EXISTE.** Parecía que mover 13 tarjetas de «Lista para entrega» a Fortalecer
  las sacaría del tablero de Operación 72 — la memoria decía que al pasar a
  Fortalecer «la persona deja de ser de consolidación». **Era falso para el
  tablero**: eso solo vale para la **carga** del consolidador
  (`consolidadoresDisponibles`), y el tablero **no mira `phase`**. Una
  advertencia falsa pesa igual que un dato en una decisión, y la habría tomado
  con miedo de algo que no pasa.
- **⚠️ CUANDO EL EQUIPO ESCRIBE ALGO DENTRO DE UN CAMPO QUE NO ES PARA ESO,
  ESTÁ PIDIENDO UN CAMPO — Y DE PASO TE DICE QUÉ FORMA DARLE.** Antes de
  construir Restaurados y Mentorías medí cómo se llevaban hoy: **tres grupos
  tenían «(MENTORÍA)» pegado al final del nombre** de una Casa de Fe, con su
  líder, sus miembros y su día de reunión. Eso contestó solo la pregunta de
  diseño —no hacía falta ningún modelo nuevo, bastaba una columna `kind` en
  `faith_house_group`— y los cuatro tipos heredaron gratis nueve cosas que un
  modelo aparte habría obligado a duplicar. Es la misma señal que los 7 grupos
  con la pareja metida en el nombre (21-sep). **La forma ya estaba probada por
  el uso; lo único que faltaba era el sitio donde decirla.**
- **⚠️ AL AÑADIR UN TIPO A UNA TABLA QUE YA EXISTE, BUSCAR QUIÉN DA PERMISOS
  POR PERTENENCIA A ESA FILA.** `puedeRevisarElTaller` concede revisar el
  taller por **estar en el grupo**, así que la columna `kind` nueva, que no
  tiene nada que ver con talleres, habría dado ese permiso al líder de
  cualquier mentoría **sin que nadie lo concediera y sin que `tsc` dijera
  nada**. Lo mismo valía para el recordatorio y el correo. **Un tipo nuevo en
  una tabla compartida amplía en silencio todo lo que consultaba esa tabla sin
  filtrar** — hay que recorrer cada consulta y decidir una por una, no suponer
  que lo que servía para una fila sirve para todas.
  ⚠️ **Y ESTA REGLA SE COBRÓ UNA SEGUNDA VEZ EL 26-NOV, EN UN SITIO QUE NO ES
  UNA CONSULTA: UN RÓTULO.** Los tres tipos de `faith_house_group` se auditan
  con **la misma acción** (`casa_de_fe.grupo_borrado`), y «Actividad del día»
  deducía el tipo **del nombre de la acción** — así que al borrar un grupo de
  Restaurados su línea decía **«borró la Casa de Fe»**. Se vio al borrar el
  duplicado de Julian & Claudia (§8), no leyendo el código. Arreglado: el tipo
  viaja en el **metadato** (`tipo`) y lo lee `claveDeGrupoBorrado`, que **se cae
  al nombre de la acción para las filas viejas** —las de antes del 26-nov no lo
  llevan— para que ninguna línea ya escrita cambie de significado.
  **Lo que esto añade a la regla: al compartir una tabla, lo que hay que
  recorrer no son solo las consultas, son también los TEXTOS que nombran la
  fila.** Y si una acción de auditoría va a servir para varios tipos, **el tipo
  se escribe en el metadato el día que se crea**, porque borrada la fila no hay
  dónde ir a buscarlo.
  ⚠️ **Y UNA TERCERA VEZ EL 7-DIC, AL REVÉS Y CON LA REGLA DELANTE: UNA REGLA
  NUEVA SOBRE UNA TABLA COMPARTIDA SE ACOTA POR TIPO *ANTES* DE ESCRIBIRLA, NO
  DESPUÉS.** Las dos veces anteriores el riesgo era un tipo nuevo que ampliaba
  una consulta vieja. Esta fue lo contrario: el usuario pidió que los miembros
  de una Casa de Fe colgaran de quien la lleva, y yo lo construí **para los
  cuatro tipos** sin preguntar cuáles. Tuvo que volver a acotarlo al verlo
  desplegado, con un caso que lo dejaba claro: Juan Felipe lleva «Restaura2
  Jairo & Yuli», y **Jairo y Yuli son de la mesa ministerial** — colgarlos de él
  decía algo falso de la estructura de la iglesia. Se cayeron 28 de las 61 ramas.
  **Dos cosas que repetir:**
  - **Cuando la petición nombra un tipo —«casa de fe»—, es ESE tipo**, no la
    tabla que lo guarda. Lo general se pregunta, no se supone.
  - **Y la respuesta por defecto ya estaba escrita:** `rotulos.conTaller` lleva
    desde el 27-oct trazando esa misma frontera para el taller, el correo y el
    recordatorio. **Antes de decidir el alcance de algo que depende del grupo,
    mirar qué hace esa frontera** — estaba a un `grep` de distancia.
  - La salida que queda puesta: un **`switch` exhaustivo** sobre los cuatro
    tipos (`elGrupoCuelgaEnLaRed`), para que un quinto **no compile** hasta que
    alguien decida si entra.
- **⚠️ EL ARTÍCULO INDEFINIDO DELANTE DE UN SUSTANTIVO NO ES EL QUE VA SOLO.**
  «un grupo» pero «asignen **uno**». El catálogo de rótulos guardaba un solo
  campo para las dos cosas y la pantalla decía «Cuando te asignen un,
  aparecerá aquí». No lo vio nadie leyendo el código: salió al **imprimir
  juntas todas las frases generadas**, que es la prueba que hay que hacer
  siempre que un texto se arme por plantilla con género y número.
- **El orden en la pantalla es la única forma de decir ciertas cosas sin un
  cartel**: lo que caduca o bloquea a alguien va **arriba del todo**.
- **⚠️ SI UN NÚMERO SE PUEDE PULSAR PARA VER DE DÓNDE SALE, EL NÚMERO Y SU
  LISTA TIENEN QUE CONTARSE CON LA MISMA REGLA, ESCRITA UNA SOLA VEZ.** En
  Oración el recuadro se cuenta en memoria y su filtro en el `WHERE` de la
  consulta: con «7 días» puesto en los dos sitios, basta tocar uno para que
  arriba diga 5 y abajo salgan 7, y nada avisa. Se comparte la función que
  calcula el límite, y se prueba el **caso borde**.
- **⚠️ EL ÚLTIMO TRAMO DE CUALQUIER SERIE TEMPORAL CASI SIEMPRE ESTÁ EN CURSO.**
  La semana en curso lleva dos días y el mes en curso, diez. Dibujado igual que
  los demás, **la línea cae a plomo al final siempre** y parece un derrumbe cada
  vez que alguien abre la pantalla. Va con trazo discontinuo y punto hueco, y
  la tabla lo dice con palabras.
- **⚠️ Un pico que no es trabajo no va en la gráfica del trabajo.** Las bajas de
  Operación 72 son limpiezas de lista: 198 de 211 en ocho días, 67 en uno solo.
  Sumadas a la línea de movimientos, una semana de 25 pasa a 99 y la gráfica
  deja de medir lo que su título dice. Van en su propia gráfica. Es la misma
  regla que dejó el import de agosto fuera del histórico.

### 12.7 Datos y fusiones de fichas

- **El hito REGISTRO no se pisa** con el del duplicado: su fecha sería la del
  día en que se creó el duplicado.
- **Un campo en blanco no borra lo que ya estaba** (`coalesce(nullif(...))`).
- **Mirar CADA VEZ de qué lado está el contacto de HighLevel y las fechas
  buenas de los hitos**: en cuatro fusiones vinieron con la ficha vieja y en la
  quinta con la nueva.
- **Al fusionar, revisar nombre Y apellidos**, no solo apellidos.
- **Lo marcado a mano manda sobre lo automático.**
- **⚠️ ANTES DE CREAR UNA FICHA POR SQL, LEER `crearRegistroEnTransaccion`
  ENTERA: SON OCHO ESCRITURAS, NO TRES.** `person` · **`member_code`** (el
  código de miembro, que es el que más fácil se olvida y sin él la persona no
  puede entrar al taller) · `learner_profile` · `operation72` · **dos
  `milestone`** (REGISTRO completado y OPERACION_72 en curso) · **tres filas de
  `audit_log`** · **dos `integration_event`**. Y si la persona trae petición de
  oración, una novena en `prayer_request` con `origin: REGISTRO`.
- **⚠️ Y el consolidador NO se elige a ojo: se corre la regla.** La carga de
  `asignarConsolidador` **no es «personas activas»**, es **fase GANAR con la
  Op72 en una de las cinco columnas del tablero** — con el otro criterio salen
  números muy distintos (Johanna, 7 contra 12). El desempate importa: mayor
  cupo libre y, a igualdad, **el primero por nombre**, porque el `reduce` solo
  sustituye con mejora estricta sobre una lista ordenada por `fullName`.
- **⚠️ Las marcas de tiempo de un INSERT a mano van como
  `now() AT TIME ZONE 'UTC'`**, nunca `CURRENT_TIMESTAMP`: las columnas son
  `timestamp without time zone` que guardan UTC, y dejarlo a la zona de la
  sesión es la trampa de §12.1. Se comprueba contra una fila que ya exista.
- **✅ UN TELÉFONO REPETIDO NO ES UN PROBLEMA, Y ESO LO DECIDIÓ EL USUARIO
  (25-nov). NO VOLVER A SACARLO COMO HALLAZGO.** Sus palabras: los números que
  se repiten son de **menores de edad o de gente sin celular propio, que da el
  de un familiar**, y eso está previsto. **Lo que identifica a cada persona es
  su código de miembro** (6 dígitos, único), que es con lo que entra al taller,
  y **se lo entrega su líder de Casa de Fe en la mano**. Así que un contacto del
  CRM compartido con un pariente **no impide que la persona entre**: el camino
  automático (WhatsApp y correo) es una comodidad, no el canal oficial.
  ⚠️ **Lo que SÍ queda como consecuencia real, y es lo único que vale reportar
  de un enlace compartido:** todo lo que el sistema escribe cae en la tarjeta
  del pariente, así que **el WhatsApp saluda a otra persona**, y si el teléfono
  del contacto **NO es el de la persona** (el caso de Amanda Suarez, §9) el
  mensaje llega a un tercero ajeno. Eso segundo no es el caso de los familiares
  y hay que distinguirlos antes de hablar: **comparar el teléfono de la ficha
  con el del contacto** es lo que los separa.
- **⚠️ Y HAY UN SEGUNDO IMÁN, QUE NO ES EL TELÉFONO: UN CORREO DE RELLENO.**
  `/contacts/upsert` casa **también por correo**, así que un correo inventado que
  el equipo reutiliza —`notiene@gmail.com`— engancha a cualquiera que se exporte
  con él al contacto de quien ya lo tenía. Comprobado el 24-nov: en HighLevel hay
  **exactamente un** contacto con ese correo, el de *luz mery quesada*, y de él
  cuelga la ficha de **Amanda Suarez**, cuyo teléfono es **otro**. Es la misma
  trampa del teléfono una casilla más allá, y **más difícil de ver**, porque el
  teléfono distinto hace que el mensaje se vaya a un número que no es de nadie
  conocido. En la plataforma solo hay **3 correos repetidos** y los tres son los
  pares legítimos de §8, así que el peligro no es la base: es el dato de relleno.
- **⚠️ UN TELÉFONO REPETIDO NO DA UN DUPLICADO: SE TRAGA AL RECIÉN LLEGADO.**
  El webhook de registro casa por teléfono, y si el número ya está en otra
  ficha **engancha el contacto nuevo a ESA ficha y no crea nada**. El único
  rastro es una fila `highlevel.contacto_vinculado` con criterio «Mismo
  teléfono registrado»; desde fuera se ve igual que un registro perdido. Pasó
  con Maricela Rojas el 20-oct.
- Todo en **una sola transacción**, probada antes con `BEGIN … ROLLBACK`.

### 12.8 Método de trabajo

- **Medir antes de diseñar.** Varias veces el dato cambió el trabajo: las
  parejas metidas dentro del nombre del grupo, los 13 consolidadores fuera de
  fase, las 64 casillas que no eran 43 preguntas.
- **Antes de teorizar sobre un dato raro, leer la observación que lo
  acompaña.** El equipo casi siempre escribió la verdad en alguna parte.
- **Una observación del equipo es evidencia, no prueba**: cruzarla con el resto
  del expediente antes de mover a alguien.
- **Probar al revés es lo que hace valer una prueba**: romper a propósito y
  comprobar que fallan **exactamente** las que deben.
- **Cuando una prueba falla dos veces seguidas, sospechar de la prueba.**
- **Para verificar una pantalla sin navegador**: correr su lógica con datos de
  producción y cruzarla con algo que el usuario ya vio.
- **Para saber si una credencial de la base sigue sirviendo, pedirle al sitio
  algo que la use.** No hace falta preguntar.
- **⚠️ SI UN WHATSAPP SALIÓ O NO, LO DICE EL HISTORIAL DEL CRM — NO HACE FALTA
  PREGUNTARLE AL USUARIO POR SU BANDEJA, Y SU RECUERDO PUEDE ESTAR EQUIVOCADO.**
  El 24-nov dijo «no me llegó nada» del segundo envío de prueba y yo iba a
  cerrar «Permitir reentrada» como apagada. El historial decía **dos mensajes,
  los dos `read`**, con 3 minutos de diferencia y el **texto idéntico** — que es
  justo por lo que no se nota el segundo. Se lee con
  `/conversations/search?locationId=…&contactId=…` y después
  `/conversations/{id}/messages`, con **`Version: 2021-04-15`** (la otra versión
  no sirve ahí). Trae `direction` y **`status`** (`read`, `delivered`,
  `failed`), que es lo único que distingue «el CRM aceptó nuestra escritura» de
  «el mensaje llegó» — la lección del §12.6 que llevaba un mes sin herramienta.
  ⚠️ **Y un `failed` tampoco se interpreta solo:** el de Jose Duvan parecía
  confirmar que el remapeo faltaba, y al mirar su historial completo tenía
  **2 de 2 fallidos**, uno de antes de cualquier cambio — ese número no está en
  WhatsApp. **Antes de culpar al cambio de hoy, mirar si ese contacto recibió
  alguno alguna vez.**
- **⚠️ PARA PROBAR UN DISPARADOR AJENO HAY QUE DISPARARLO DOS VECES: EL PRIMER
  ENVÍO NO PRUEBA LA REENTRADA, PORQUE ES LA PRIMERA ENTRADA.** El 26-nov el
  aviso de petición salió a la primera y la tentación era cerrarlo como
  «funciona»; «Permitir reentrada» decide si sale **la segunda vez**, y de eso
  el primer disparo no dice nada. Se disparó otra vez, con **texto distinto a
  propósito** (dos mensajes idénticos se leen como uno solo: la lección del
  24-nov), y salieron los dos. Es la trampa que lleva meses en §6 un nivel más
  arriba: no basta con quitar y poner la etiqueta si el flujo no deja entrar, y
  no basta con un envío para saber si deja.
  ⚠️ **Y lo mismo por el otro lado: decir qué NO prueba la prueba.** Esos dos
  envíos **no prueban la «Ventana de tiempo»**, porque cayeron a las 5 de la
  tarde, dentro de cualquier franja de oficina. Eso solo lo prueba un disparo de
  madrugada, y hay que escribirlo como pendiente en vez de darlo por bueno.
- **⚠️ SI EL USUARIO PIDE ALGO QUE ESTE PROYECTO YA DECIDIÓ AL CONTRARIO, EL
  COMENTARIO QUE LO DICE ES PARTE DEL TRABAJO — Y HAY QUE ACTUALIZARLO.** El
  7-dic pidió que los miembros de una Casa de Fe colgaran de su líder en el
  árbol, y `NodoDeRed.reune` llevaba escrito desde el **23-sep** que **él mismo
  había decidido lo contrario**, con el argumento de que dejaría a la misma
  persona en dos sitios. Tres cosas que repetir:
  - **No se construye sin enseñarle lo que decidió antes y por qué.** Se le puso
    el número actualizado delante (eran 9 de 20 entonces, **31 de 60** hoy) y un
    mockup; decidió al revés a propósito, y eso es su derecho.
  - **Y entonces el documento se reescribe en el mismo cambio**, con la decisión
    nueva, su fecha y su motivo. Un comentario o una línea de memoria que
    contradice al código se lee como verdad al mes siguiente — es exactamente
    lo que pasó con la plantilla del taller (§12.6).
  - **Buscar la decisión vieja es parte de medir.** Aquí estaba en el propio
    archivo que había que tocar; en otros casos está en §12 o en la bitácora.
- **⚠️ DOS MEDIDAS DE LO MISMO QUE NO CUADRAN SON LA SEÑAL, Y LA EQUIVOCADA
  SUELE SER LA MÍA.** Contando las ramas que añadiría el árbol me salieron
  **15**, y los pares miembro↔líder eran **68**. En vez de dar el 15 por bueno
  —habría dicho que el cambio apenas servía— se persiguió la diferencia: mi
  consulta exigía cuenta **también al hijo**, y las ramas reales eran **61**.
  **Antes de informar un número que cambia una decisión, buscarle un segundo
  camino y ver si coinciden.**
- **⚠️ Y ANTES DE DISPARAR UNA PRUEBA SOBRE UN CONTACTO REAL, LEER Y GUARDAR LO
  QUE VA A PISAR.** El campo «Aviso de petición» del contacto del usuario
  llevaba dentro el mensaje real de una petición del día anterior; la prueba lo
  sobrescribe. Se guarda el valor antes, se restaura después, y **se mira si la
  etiqueta ya estaba puesta** —lo estaba, así que añadirla sin quitarla primero
  no habría disparado nada y la prueba habría «fallado» por el motivo
  equivocado.
- **⚠️ NO abrir el PR hasta que TODO esté empujado** — el usuario fusiona en
  minutos. **Y si aparece trabajo nuevo con un PR ya abierto, se abre OTRO PR:
  no se apila sobre el abierto** (así entró a medias el #112).
  **⚠️ ESTO HA COSTADO CINCO MERGES A MEDIAS, Y LA CAUSA SOY YO, NO GITHUB.** La
  última, el #121 el 16-oct: abrí el PR y **empujé un commit más a la misma rama
  después**; GitHub fusionó la cabeza que tenía cuando se abrió (`40ef462`) y
  dejó la nueva (`ab113e2`) fuera de `main`. **Un push a una rama con PR abierto
  NO garantiza que el merge se lo lleve.** Si ya ocurrió: la rama queda con lo
  que falta encima de lo ya fusionado, así que **se abre un PR nuevo** —
  `git log --oneline origin/main..origin/<rama>` dice exactamente qué quedó
  fuera, y si sale un solo commit, eso es todo lo que hay que fusionar.
- **⚠️ AL REEMPLAZAR UNA PRUEBA POR SU NOMBRE, COMPROBAR QUE NO TE LLEVASTE LAS
  VECINAS.** El 19-nov reescribí una prueba cortando «desde su nombre hasta el
  final del archivo» y me llevé **las dos siguientes**, que eran justo las que
  vigilan el reparto del lote. **382 en verde se ve exactamente igual de bien
  que 384**: lo delató un **aviso de lint por un import sin usar**, no las
  pruebas. Mirar el número de pruebas antes y después, o cortar por el final
  exacto del bloque.
- **⚠️ EL CONTENEDOR PUEDE ARRANCAR EN UNA RAMA VIEJA, Y ENTONCES EL `CLAUDE.md`
  QUE SE CARGA ES VIEJO TAMBIÉN.** El 19-nov la memoria salió sin nada del
  13-nov y parecía trabajo perdido; estaba todo en `main`, pero el árbol estaba
  en una rama de octubre. **Antes de alarmarse: `git branch --show-current` y
  `git log origin/main`.** Y acordarse de `npm install` + `npx prisma generate`,
  que en un contenedor nuevo no están.
- **Squash sobre historia ya fusionada duplica código**: al reiniciar la rama
  desde `main`, verificar que no quedó nada duplicado.
- **⚠️ `execute_sql` del MCP se cuelga 60 s** con `do $$ … raise notice`, con
  `create temp table` y con **una transacción de varias sentencias y un
  `select` final**. Usar **CTEs de escritura con un `select` final**, o partir
  en varias llamadas. Al agotarse, comprobar en el acto `pg_stat_activity` y
  `pg_locks` — hasta hoy siempre quedó en 0 y 0.
- **Toda acción nueva de auditoría necesita su `case` en `actividad.ts`** o sale
  como texto crudo, y su entrada en el catálogo de `audit.ts` o no compila.
- **Todo webhook público nuevo va en `RUTAS_PUBLICAS`** o el middleware lo
  redirige con 307.
- **⚠️ UN SCRIPT QUE EDITA ARCHIVOS CON EXPRESIONES REGULARES PUEDE BORRAR MEDIO
  ARCHIVO Y SEGUIR SALIENDO «ok».** El 26-nov un script mío para añadir un
  import a tres archivos dejó `actividad.ts` **con 1 531 líneas menos** —de 1 539
  a 8— y escribió «ok» por pantalla: la rama que no encontraba el patrón
  reconstruía la cadena mal y la escribía igual. **Lo delató `git diff --stat`,
  no el script.** Dos cosas: **mirar `git diff --stat` después de cada edición
  por script**, que cuesta un segundo y enseña el tamaño del daño; y para un
  cambio de una línea en un archivo que no es el del trabajo, **usar la
  herramienta de edición exacta en vez de un script** — un `replace` que falla
  no escribe nada, un script que falla escribe lo que sea. Se restauró con
  `git checkout --` porque el archivo estaba limpio en HEAD; si hubiera llevado
  trabajo sin commitear, se habría perdido.
- **⚠️ UN BUILD NO SE LANZA CON `| tail`: EL PIPE SE QUEDA CON EL CÓDIGO DE
  SALIDA DE `tail` Y UN FALLO SE LEE COMO «exit 0».** Pasó el 25-nov: di por
  verde una compilación que había fallado, y lo único que asomaba en las 6
  líneas del final era un objeto de error sin contexto. Se lanza **sin pipe**,
  redirigiendo a un archivo, y se lee `$?`; o se mira `${PIPESTATUS[0]}`.
- **⚠️ `npm run cf:build` puede fallar EN ESTE CONTENEDOR por las fuentes de
  Google** (`Can't resolve '@vercel/turbopack-next/internal/font/google/font'`)
  **aunque el código esté bien**: el 15-nov la rama sin cambios fallaba igual.
  Antes de culpar al código, `git stash` y compilar. Para verificar: `next build
  --webpack` con `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` (bitácora del 15-nov).
- En este entorno: `pdftoppm`, `pypdf` y `pdfminer` fallan (el `cryptography` de
  Debian está roto); sirve **`pypdfium2` + `pillow`**, y `pip install --upgrade
  cffi` lo arregla.

## 13. Bitácora · índice

> **El historial completo NO se carga con este archivo**: vive en
> `docs/bitacora/<año>-<mes>.md`. Aquí queda **una línea por entrada**, para
> saber que algo existe y poder ir a buscarlo.
>
> **Cómo se busca:**
> `grep -n "<palabra>" docs/bitacora/*.md` → archivo y línea ·
> `sed -n '<desde>,<hasta>p' docs/bitacora/<mes>.md` → la entrada entera.
> Buscar por el nombre de la pantalla, del archivo, del campo o del error
> suele funcionar mejor que por la fecha.
>
> **Al terminar un trabajo importante**, la entrada nueva va **arriba del
> archivo del mes** y su renglón **arriba de este índice**. Si de ese trabajo
> sale una regla general, va **además** a §12.

### `docs/bitacora/2026-12.md` — diciembre de 2026 (1 entrada)

- **7-dic** · **El árbol de la red cuelga también por la Casa de Fe, y la decisión del 23-sep queda revertida** · el usuario dijo que el árbol no enseña a quien de verdad reúne: **Hárold reúne cada semana a Harver y a Krystel y los dos colgaban de Juan Felipe**, su mentor · ⚠️ **pero su SEGUNDO ejemplo ya funcionaba** —las 5 de la pastora Alejandra ya eran sus 5 discípulas—, y el hueco estaba en otros: Alejandro reúne a 18 y **11 no aparecían** · ⚠️ **y el propio código llevaba escrito desde el 23-sep que él había decidido lo contrario**, con el mismo argumento del duplicado (9 de 20 entonces, **31 de 60** hoy): se le puso el número delante y un mockup, decidió al revés, y **el comentario se reescribió en el mismo cambio** · ✅ cero ciclos hasta 10 saltos, y el árbol ya admitía hojas sin cuenta, así que no hubo que tocar el modelo · ⚠️ **una medida mía dio 15 ramas cuando eran 61** (mi consulta exigía cuenta también al hijo), y lo delató que 15 no cuadraba con los 68 pares · ⚠️ **y el acote lo tuvo que pedir él después de verlo desplegado: SOLO Casa de Fe** —Juan Felipe lleva «Restaura2 Jairo & Yuli» y **ellos son de la mesa ministerial**—, así que de 61 ramas quedan **33** y se van 20 de Alpha, 5 de Restaurados y 3 de mentorías · **§12.6 por tercera vez y con la regla delante**: lo construí para los cuatro tipos sin preguntar, y `rotulos.conTaller` ya trazaba esa frontera desde el 27-oct · ✅ la regla sale a **`arbol-ramas.ts`** con 12 pruebas, `elGrupoCuelgaEnLaRed` es un **`switch` exhaustivo** (un quinto tipo no compila) y **`armar` dejó de sumar los hijos** para no contar dos veces a 31 personas · las dos reglas **probadas al revés** · ⚠️ y lo que NO se pudo: **`cargarArbol` no se ejecutó** (no hay `DATABASE_URL` aquí), se comprobó la regla en SQL, y **no hay huella de despliegue** porque `bg-verde-100` ya se usaba en 22 archivos.

### `docs/bitacora/2026-11.md` — noviembre de 2026 (9 entradas)

- **26/27-nov** · **El aviso de petición por fin sale, y la causa del mes no era un caché: era un formulario sin guardar** · el usuario dijo «hazlo tú» y no se podía: **`POST /workflows/` da 403 `WORKFLOW_API_NOT_ENABLED_FOR_LOCATION`** —no es el token, es una lista blanca; el control: una ruta inventada da 404— · ni por `/conversations/messages` (el token **sí** puede mandar y `templateId` es real, pero apunta al almacén de HighLevel, **vacío**) ni por Meta (**`code 10`**, falta `whatsapp_business_messaging`) · ✅ **pero LEER los flujos sí: `status`, `version` y `updatedAt`**, que es la herramienta que llevaba un año faltando · y destapó que **el flujo del aviso no estaba sin probar: NO EXISTÍA** · ⚠️ **y la corrección que más duele, porque es mía: «re-elegir la plantilla no refresca la copia» NO estaba probado** — el flujo del taller tiene `updatedAt` del 19-nov, así que **ese cambio nunca se guardó**; construí una teoría que encajaba con el síntoma, la escribí como hecho y di un consejo equivocado · ✅ el usuario lo montó, estaba en **`draft`** (el único de 43 sin publicar) y lo publicó · ⚠️ **la prueba son DOS disparos, no uno: el primero no prueba la reentrada** porque es la primera entrada — el segundo salió, así que **«Permitir reentrada» está encendida**; y los dos **no** prueban la «Ventana de tiempo», que cayó en horario de oficina · **primer caso real** (María Isabella, solo oración): 16 correos y 15 WhatsApp en **5 segundos**, 12 `delivered` y 3 `read`, y **Ruth contestó a los 98 segundos** · ⚠️ **las dos consejerías anteriores nunca salieron por WhatsApp** (cero mensajes en las dos ventanas, con `porWhatsapp: true` en la auditoría) y la del 13-nov **perdió 6 de 16 correos** por el 429 · ⚠️ §7 llevaba 8 días diciendo que el WhatsApp sale «solo cuando urge llamar», y es falso desde el 19-nov · ✅ **el saludo entero**: 8 de 15 iban por la mitad y dos sin ni medio nombre («¡Hola, **Pastores**!», «¡Hola, **Pastor**!»).

- **26-nov (tarde)** · **Un duplicado borrado, y el rótulo que llamaba «Casa de Fe» a un Restaurados** · ⚠️ **mi «3 de 64» estaba mal contado** —era la cuenta del error de texto, y sin filtrar por tipo— y lo que la pregunta del usuario destapó fue otra cosa: barridos **todos** los grupos, el único líder con dos a la misma hora tenía **el mismo grupo metido dos veces**, separado por un guion en el nombre · borrado el del 13-nov con la auditoría **antes del `delete` y en la misma sentencia**, `actor_id` vacío a propósito y el motivo dentro · después: **0 líderes con dos grupos a la vez** · ⚠️ **y al leer el código del borrado antes de imitarlo salió el fallo**: los tres tipos de `faith_house_group` comparten la acción de auditoría, así que «Actividad del día» deducía el tipo del nombre de la acción y decía «borró la Casa de Fe» de un Restaurados — **§12.6 otra vez, pero en un RÓTULO y no en una consulta** · el tipo pasa al metadato, con caída al nombre de la acción para las filas viejas.

- **26-nov** · **La copia ajena no se refresca: se le cambia la llave** · ⚠️ **re-elegir la plantilla en la acción NO refresca nada** —mi consejo estaba mal—: el mensaje llegó `read` pero con el cuerpo **ORIGINAL**, el de antes de mis dos ediciones · ⚠️ **y el marco viejo limita lo que se puede DECIR**, no solo cómo se ve: trae su propia frase «Ya quedaste en tu Casa de Fe» **sin género**, que era justo lo que había que cambiar · ✅ **la salida es un NOMBRE nuevo**, `acceso_taller_casa_de_fe_v2`, porque de ese nombre HighLevel no tiene copia que conservar — **cuando un caché ajeno no se puede invalidar, se le cambia la llave** · ✅ **el saludo de medio nombre arreglado** (52 de 538): `person.first_name` entero en el campo nuevo «Nombres» · ✅ **«a la 1:00»** en los cuatro sitios, con `aLaHora`, que recibe la hora ya formateada y vale para `horaLegible` y para `Intl` · ⚠️ **y un script mío dejó `actividad.ts` con 1 531 líneas menos escribiendo «ok»**: lo delató `git diff --stat`.

- **25-nov** · **El camino de tres variables no se pudo, y la vuelta atrás es la que funciona** · ⚠️ **la acción de WhatsApp del flujo guarda su PROPIA copia de la plantilla**: el usuario remapeó y siguió fallando, porque sobre la copia vieja **no hay tercera casilla que mapear** · **demostrado con un antes y un después sobre el mismo número**: 2 variables con 2 mapeadas → `read`; 3 con 2 → `failed` · ⚠️ **y costó una persona real**: Milena Saenz entró el 24-nov, **no tiene correo** y su único camino falló, con la auditoría diciendo `porWhatsapp: true` · decisión del usuario: **volver a dos variables** y meter el mensaje entero en «Enlace de talleres», el campo que el flujo ya tenía mapeado — el nombre del campo queda mintiendo, pero **no depende de que nadie refresque nada** · el orden importa y se eligió a propósito: **la plantilla primero** (los envíos se arreglan en el acto, con el enlace) y el código después (devuelve la confirmación).

- **24/25-nov** · **El barrido de los 538 enlaces al CRM, y tres cosas que desmontó** · ✅ el texto nuevo quedó **comprobado vivo** con un ingreso real del 21-nov, y la plantilla **APPROVED** · ⚠️ **«no me llegó nada» era falso y lo desmontó el historial del CRM: dos mensajes, los dos `read`**, con texto idéntico 3 minutos aparte — **«Permitir reentrada» SÍ está encendida**, y por fin hay forma de leer si un WhatsApp salió (`/conversations`, `Version: 2021-04-15`) · del barrido: **52 de 538 saludan con medio nombre** y **7 enlaces apuntaban a otra persona**, en **tres mecanismos distintos** · ⚠️ **mi primera clasificación agrupaba por apellido compartido, que es justo lo que comparten madre e hija**: tuve que rehacerla por nombre de pila · ✅ **el usuario cerró el caso de los teléfonos repetidos**: son menores o gente sin celular propio, y **el código de miembro es lo que identifica**, entregado en mano por el líder · ⚠️ **imán nuevo que §12.7 no tenía: un correo de relleno** (`notiene@gmail.com`) engancha por correo, y ahí el teléfono **no** coincide, así que el mensaje se va a un tercero · ⚠️ **cuatro contactos se llamaban «Santiago Viveros»: nacieron bien y los renombraron el 13-nov DENTRO de HighLevel** (cero filas en nuestra auditoría), así que el arreglo puede no durar.

- **19-nov (tarde)** · **«Ya quedaste inscrito en la Casa de Fe», y un mensaje entero que se escribía para nadie** · la frase que pidió el usuario **no estaba en el sistema**: vivía en el texto FIJO de la plantilla de Meta, igual para los 61, así que no podía llevar género · ⚠️ **y al mirarlo: el campo «Confirmacion de casa de fe» se escribía desde el 30-oct y ninguna plantilla lo leía** —la confirmación entera (casa, día, hora, dirección, líder) moría en el CRM, y **21 de 21 tienen celular contra 11 de 21 con correo** · la plantilla pasa a **tres variables** y la frase se mueve dentro: «inscrita» / «inscrito», y neutra para los **9 de 61 sin el dato** · ⚠️ **dibujarlo con casas de verdad sacó que 31 de las 56 se llaman «Casa de fe …»**, o sea que el 55 % de los mensajes decía «en la Casa de Fe «Casa de fe Ana Lopez»» — y el texto viejo tenía el mismo fallo sin que nadie lo viera · los 31 nombres reales dictaron el recorte, y dos lo rompían (la barra vertical y la «Fé» con tilde) · ⚠️ **la ventana de riesgo se dice en voz alta**: 3 variables con 2 mapeadas no manda nada, y van ~1 ingreso al día.

- **19-nov** · **El aviso perdía 6 correos de 16, y el token de Meta destapó que el taller ya está arreglado** (`0619325` + `664eae6`) · ⚠️ **el primer aviso real mandó 16 `fetch` a la vez y Resend rechazó 6 con un 429** («10 requests per second»): seis pastores sin enterarse de una consejería, y **lo único que lo delató fue la fila de auditoría** · se pasa a `/emails/batch`, que **cuenta como UNA petición** · el lote obliga a casar por índice, así que nace `repartirEnvios` con su contrato escrito · ⚠️ **las plantillas NO se tocan por la API de HighLevel** (204 KB de catálogo, cero menciones de WhatsApp): se tocan por **Meta**, y montarlo costó cuatro tropiezos —app propia, rol dentro de la app, **el id de la URL no es el de la WABA**, y el formulario de credenciales no sirve en una conversación larga— · ✅ **y lo primero que se leyó corrige §6: las 76 plantillas están APROBADAS y `codigo_ingreso_escuela` ya no existe** · `aviso_peticion` creada por API · el WhatsApp pasa a salir **en las tres** porque la medida (2 peticiones al mes) tumbó mi argumento · ⚠️ **al reescribir una prueba me llevé las dos siguientes, y lo cazó el lint, no las pruebas**.

- **15-nov** · **«Cuéntanos tu milagro» pasa a la plataforma**: `/milagros` (pública, el diseño del usuario tal cual) y la vista **«Testimonios»** (PASTOR y ADMIN de entrada) · ⚠️ **la clave «Equipo» de su página original no protegía nada**: la lista se leía con la llave pública de la página · no se enlaza a ninguna ficha ni avisa a nadie (decisión del usuario) · la descarga a Excel lleva **su propio guardia** y el CSV **neutraliza fórmulas** · ⚠️ **`cf:build` local falla por las fuentes de Google también SIN el cambio**: se verificó con `next build --webpack` y fuentes simuladas.
- **13-nov** · **Los pastores y la mesa ministerial reciben cada petición nueva** (`ad086fb` + `702c590`) · ⚠️ **lo que pedía NO era un permiso, y arranqué midiendo el equivocado**: «la lista de a quién avisa el sistema» y «la lista de quién ve qué» son dos cosas distintas · **22 de las 24 peticiones de noviembre vienen del REGISTRO**, que ya reparte consolidador: avisar de todas serían ~960 correos al mes, así que solo avisa de las que llegan por el link (2 al mes) · quién recibe es una columna de la cuenta y **no se deriva del rol**, porque derivarlo obligaría a hacer pastores a tres mentores solo para que les llegue un correo · ⚠️ **dibujarlo con las dos peticiones reales sacó cuatro faltas**, y la primera suponía el género («que alguien **la** llame») con Juan Felipe delante · ⚠️ **el patrón bueno es NO llamar a `nombreDePila`**: `person.first_name` ya guarda los NOMBRES · ⚠️ **y el recordatorio de Casas de Fe sí tiene ese fallo, vivo** · el WhatsApp sale solo cuando pide que alguien llame, y **el bloqueo se audita y se pinta** · ⚠️ **al cambiarle el rol a Nora quedaron cinco excepciones por cuenta que le ganan al rol**: era administradora sin ver «Dados de baja».

### `docs/bitacora/2026-10.md` — octubre de 2026 (31 entradas)

- **27-oct** · **Restaurados y Mentorías: dos tipos de grupo más, del mismo molde** (`53838e5`) · ⚠️ **la medida dijo que no hacía falta modelo nuevo: el equipo YA llevaba 3 mentorías escritas dentro del NOMBRE de una Casa de Fe** —`faith_house_group` gana `kind` y los tres tipos heredan gratis líder, encargados, miembros, día/hora/dirección, mapa, calendario y filtros de línea · los rótulos de los cuatro bloques salen de **un solo molde** (`tipo-de-grupo.ts`), porque la falta no está en la primera copia sino en la cuarta · ⚠️ **el permiso de revisar el taller se habría ampliado EN SILENCIO** (lo da la pertenencia al grupo) · correo, código del taller y recordatorio siguen siendo **solo de Casa de Fe** · ⚠️ «asignen **un**» (el artículo delante de sustantivo no es el que va solo) · **el panel de sesiones de Alpha está muerto: 2 sesiones y 0 observaciones en 14 inscritos**.
- **27-oct** · **El reparto pasa a ser un botón arriba (Todas · Las que lleva él · Las de su línea) y manda también en el CALENDARIO** · lo que faltaba de verdad era el calendario, que seguía mezclando las 60 · vive fuera de las dos pestañas y viaja por la URL (`?lleva=`) · ⚠️ **con «directas» una sección vacía deja de ser rara**: Alejandro tiene 4 Alpha en su línea y no lleva ninguno, y el texto viejo («cambia de línea») era falso · el botón solo sale cuando hay algo que elegir, igual que el reparto.
- **27-oct** · **El filtro de línea ahora distingue lo que lleva el mentor de lo que llevan los suyos** · **Alejandro Facundo lleva 15 de las 60 Casas de Fe de su línea**; Juan Felipe, 8 de 17 · ⚠️ **la lista solo se parte cuando los dos lados tienen algo**: 9 de las 20 líneas las lleva el mentor enteras y otras no tienen ninguna propia (Administración 0 de 60) · el desplegable dice «60 casas (15 suyas)» · dentro del bloque de las directas **se quita el nombre del líder**, que sería el mismo 15 veces · ⚠️ `repartirPorLinea` **no filtra por línea**, reparte lo ya filtrado — la primera prueba se equivocó en eso.
- **27-oct** · **La etapa del recorrido pasa a reflejar dónde está la persona, no el trámite** (`364e13f`) · **64 fichas estaban mal**: 55 en GANAR estando ya en una Casa de Fe o un Alfa, y 11 con la Escuela marcada por debajo de ENTRENAR · ⚠️ **la regla CHOCA con los requisitos** y eso era la pregunta: 22 de las 55 sin mentor, y las 7 de GANAR serían un salto de dos etapas · ✅ **el tablero de Op72 NO filtra por etapa**, así que mover a nadie lo saca de él · ⚠️ **solo hacia adelante**, porque 8 personas acompañaban una casa desde ENTRENAR o MULTIPLICAR · **no se escribe el hito de transición** (nadie validó a nadie) · ⚠️ **los totales no cuadraban en uno: alguien movió una ficha a mano mientras yo medía**.
- **23-oct** · **El primer disparo del recordatorio no salió: `faith_house_reminder` VACÍA** · ⚠️ **y el diagnóstico vale porque las tres piezas comprobables están BIEN**: el worker del reloj da 404 y se le LEYÓ el código con el MCP de Cloudflare, la ruta da 401 (y 401 y no 503 prueba que algún secreto sí está puesto), y la casa del viernes a las 7:00 cumplía · el fallo está en el apretón de manos · la sospecha es el **nombre** de la variable (`x-iglesia-webhook-se…` en vez de `SECRETO`) · ⚠️ **lo que de verdad faltaba era el `console.log` del worker ajeno, que no se puede leer desde aquí**.
- **23-oct** · **Borrar y renombrar una Casa de Fe o un Alpha creados por error** (`d62f23a`) · ⚠️ **«borrar solo si está vacío» no servía por las DOS puntas**: 15 de 59 casas vacías y **14 son reales**, y la única que es una prueba **TIENE un miembro** · lo que protege es decir qué desaparece, no un guarda · el expediente no se toca (comprobado en las claves ajenas) y **el Focus Day sobrevive como hito** · ⚠️ **dibujarla con datos reales sacó cuatro faltas**: «1 persona quedan», «de el Alpha», «la Casa de Fe de la lista» y el taller nombrado en un Alpha · **0 de 65 grupos se han cerrado nunca**.
- **22-oct (noche)** · **El correo de Casa de Fe pasa a ser una confirmación de inscripción**: la reunión va primero, porque la persona quedaba inscrita **sin saber cuándo ni dónde presentarse** y los datos existían desde septiembre · medido: **24 de 59 casas sin dirección**, 6 de 58 sin género · ⚠️ **el nombre de pila NO es la primera palabra**: cortar se equivoca en **7 de 17 líderes** · dibujado con datos reales, y la primera vez lo presenté con el mismo nombre tres veces y confundió.
- **22-oct (tarde)** · **El WhatsApp del taller: el daño medido son 13 personas, no 56** (42 de 56 sí recibieron el correo) · ⚠️ **y un SEGUNDO fallo nuestro: la etiqueta no se quitaba, así que los 10 reenvíos no habrían disparado ni con la plantilla aprobada** · «Actividad del día» decía «por WhatsApp» y era mentira · **la plantilla nueva va SIN el código**: el enlace ya identifica, y el código es lo que Meta trata como OTP.
- **22-oct** · ⚠️ **El WhatsApp de este CRM no manda texto libre: solo plantillas aprobadas, y el VALOR de una variable no admite ni un salto de línea** · ⚠️ **y de paso: el WhatsApp del acceso al taller NUNCA ha salido — 56 envíos en 3 semanas con la plantilla Rechazada**, y nadie se enteró porque `acceso_enviado` afirma un hecho que no es nuestro · el mensaje se parte en dos y nace `variableDeWhatsApp` · **cerrado el mismo día: Utility aprobada en 12 min** frente a la Marketing-con-código rechazada · ⚠️ **y dos ajustes del flujo lo habrían apagado en silencio** («Permitir reentrada» y «Ventana de tiempo») · ayer eran 3 casas de madrugada y hoy son 6.
- **21-oct (tarde)** · ⚠️ **El disparador NO podía ser un workflow de HighLevel: esa cuenta no tiene activadores por horario** (4 búsquedas, 0 resultados) · lo mueve **un SEGUNDO worker de Cloudflare** con dos crons · huella 200 «Hello World!» → **404** · ⚠️ **Cloudflare no deja releer un secreto guardado** y buscarlo en el CRM costó una hora: los «webhooks» del flujo eran **«Go To»** · la ruta acepta dos secretos.
- **21-oct** · **Recordatorio de Casas de Fe por correo y WhatsApp** · ⚠️ **el worker solo exporta `fetch`, no `scheduled`**: lo dispara un workflow de HighLevel, no un cron · uno por **persona y día** (hoy serían 16 y son 10) · **si se reúne antes de las 9:00, el aviso sale la noche anterior** · la etiqueta se quita y se vuelve a poner o solo funciona un día.
- **20-oct** · **Saray y Maricela: dos «no entraron» por causas distintas** · Saray no tenía enlace al CRM (sin teléfono ni correo) · a Maricela **se la absorbió la ficha de Celina por compartir el teléfono** · ⚠️ **me equivoqué dos veces y las desmontó el dato** · Maricela creada a mano: **8 escrituras, no 3**.
- **20-oct** · ⚠️ **El consolidador NO llegaba a HighLevel al nacer en la plataforma**: `exportarContactoNuevo` no mandaba `assignedTo` y **96 de 154** se exportan así · ahora se pregunta el dueño y **solo se escribe si está vacío** · y Saray no tiene enlace porque **no tiene teléfono ni correo**, que el `upsert` rechaza en silencio.
- **20-oct** · El bloque nuevo quedó VIVO (PR #130) · ⚠️ **y mi rótulo «se saltaron un paso» era FALSO para 31 de 46**: son el atajo «ya lleva proceso», que salta la visita a propósito · pasa a **«Fueron por otro camino»** · el chunk de página dio 404 con el código vivo, **tercera vez**.
- **20-oct** · **«Fuera del recorrido» del histórico pasa de una frase a una lista abrible** · eran **141 de 508 movimientos (28 %)** resumidos en un renglón · ⚠️ **139 y 141 parecían la misma cifra y solo 96 coinciden**: separadas, salen **45 saltos reales del equipo** · los 12 pares cuadran con la ventana, comprobado contra producción.
- **20-oct** · **La 10 del taller 3 pasa de escribir a marcar** (`OPCION`, 5 opciones) · de una sola marca para que nadie pueda decir «apartamento» y «casa» a la vez · la quinta no está en el libro y se añadió adrede · ⚠️ el `UPDATE` va **incondicional** porque un guarda se quedaría en nada para siempre y sin avisar.
- **17-oct** · **Los tres recuadros de Oración filtran la lista** al pulsarlos · la ventana de tiempo sale de **una sola función** para que el número y su lista no discrepen · una prueba vigila el mapa recuadro → filtro, que si no fallaría en silencio · ⚠️ **nadie ha pulsado nunca «Ya oramos por esto»**.
- **17-oct** · **Pestaña «Histórico» en Operación 72** · ⚠️ **el informe no contaba NINGUNA baja**: 211 de 875 movimientos (24 %) y el salto más frecuente de todos invisible · sin la regla, una baja contaba como **avance** · el preview con datos reales delató que faltaba un panel (40 % fuera) · los colores de la marca fallan el validador · el último tramo va discontinuo.
- **16-oct** · **El tablero dice cuánto se movió**: ⊕ sobre cada contador y ⊖ rojo al final, con selector de periodo · ⚠️ **hay DOS acciones de baja** y una de 8 entró por la segunda · un giro en el sitio no es entrada · **115 → 21 ms** sin recorrer `audit_log` · y el fallo viejo de los contadores en cero al filtrar.
- **16-oct** · ✅ **CORRECCIÓN: el CSS SÍ es huella** — comprobado por `sha256` que producción y el build local son el MISMO archivo · el falso negativo del #120 fue mío, por comparar con un `.open-next` anterior a mi última edición.
- **16-oct** · ⚠️ **«VISITAS» contaba promesas: inflaba casi 4 veces** (43 en un mes cuando se cumplieron 11) · acordar y cumplir van los dos como `type = VISITA` y solo los separa `result` · **cinco sitios lo contaban, uno ya filtraba bien**.
- **16-oct** · ⚠️ **El #121 se fusionó A MEDIAS: QUINTA vez, y la causa fui yo** — empujé un commit a la rama DESPUÉS de abrir el PR y GitHub fusionó la cabeza vieja.
- **16-oct** · El desglose quedó VIVO (PR #120) · ⚠️ **el NOMBRE del CSS no es huella**: 66 547 vs 66 646 bytes y estaba desplegado · la prueba es **un literal que solo exista en el código nuevo**, verificado con `git grep`.
- **16-oct** · **Cada indicador del informe se abre** (quiénes, día y hora) **y Operación 72 tiene histórico** · ⚠️ **las acciones de Op72 se auditan con DOS `entity_type`** y eso daba 80 de 136 movimientos «sin origen» · el histórico no llega antes del 15-ago.
- **15-oct** · **Volver al tablero de Op72 tras una baja** · reactivar no reabría la Op72: 206 personas vivas sin tarjeta · **Casa de Fe y asignar mentor YA funcionaban** con solo estar activa.
- **14-oct** · El módulo de oración quedó VIVO (219 de 217 personas) · ⚠️ **tres merges sin desplegar en 20 h: lo arregló `Retry build`** · dos falsos negativos míos (fetch en caché, y el chunk como huella).
- **14-oct** · **Módulo de oración**: el líder de intercesión ve todas las peticiones · formulario público `/pedir-oracion` · 217 trasladadas · **un CHECK simétrico volvía imborrables las cuentas**.
- **12-oct** · **La memoria se parte en dos**: `CLAUDE.md` (siempre) y `docs/bitacora/` (se busca) · 303 → 51 KB · verificado por sha256 · el 6-sep estaba duplicado.
- **12-oct** · El código del taller se ve en la ficha de la Casa de Fe — credencial, solo viaja a quien edita; cero viajes nuevos.
- **12-oct** · El taller 2 corto quedó VIVO (PR #113) · **CUARTA vez** que un merge se lleva media rama, y la causa fui yo.
- **12-oct** · Taller 2 del prematrimonial: de 64 casillas a 34 · renumerar 1..22 · probado en el clúster de usar y tirar.
- **12-oct** · **HYPERDRIVE VIVO** (PR #110 + #111): 236 → ~80 ms · `localConnectionString` falsa · `getPlatformProxy` · **el Deploy command estaba mal en §4**.
- **12-oct** · **Pantallas de error propias** (PR #108): no había NI UN `error.tsx` en 14 meses · `statement_timeout = 10 s` · el middleware no lo atrapa nadie.
- **5-oct** · El cuestionario de líderes quedó VIVO (PR #103) · 12 temas · 63 preguntas · los DOS QR y en qué se diferencian.
- **5-oct** · **Cuestionario de Dominio para Líderes**: no es el taller de Casa de Fe · la nota solo se ve al aprobar · el servidor borra `correctChoice`.
- **3-oct** · El QR de «Actualizar datos» **inscribe en la Escuela Ser Líder** (`?escuela=1`) · y por fin se puede **retirar** a alguien.
- **3-oct** · El PR #101 entró completo · el equipo estrenó el prematrimonial a los 41 minutos · **el falso positivo del CSS idéntico**.
- **3-oct** · El prematrimonial quedó VIVO (PR #100), **pero el merge se llevó solo parte** (tercera vez) · `applied_at` es `timestamptz`.
- **3-oct** · **Prematrimonial**: 12 temas que la pareja responde por separado · comparar ORDENAR por puesto · aprobar es del tema, devolver es de uno.
- **2-oct** · **«Mis talleres»**: al entrar a una Casa de Fe le llegan código y enlace **por correo Y por WhatsApp** · los campos se buscan por nombre · abrir no es empezar.

### `docs/bitacora/2026-09.md` — septiembre de 2026 (87 entradas)

> ⚠️ **El 6-sep está DUPLICADO en el archivo**: sus dos entradas aparecen dos
> veces (la de Nora, idéntica byte a byte; la de `main`, con una palabra de
> diferencia). Son residuo del squash de ese mismo día — el que duplicó
> `resolverDeclaracion`. **No se borraron**: quitar historial es decisión del
> usuario. Aquí van con un renglón cada una, no cuatro.

- **27-sep** · **Taller virtual de Casa de Fe, un QR por tema** · el modelo de los 12 temas YA existía · renombrar un tema reasigna lo marcado · la pregunta que es un DIBUJO.
- **25-sep** · «Dejar como asistente» desde la ficha · **131 personas a las que nadie podía marcar** desde ninguna parte.
- **24-sep** · ⚠️ **El build del PR #94 falló en la migración y el sitio quedó 9 h sin actualizar** · la causa es un CANDADO · el log no lo decía · `migrar.mjs` endurecido.
- **23-sep** · **GI · Generación Imparable** · GI no cambia la línea de mentoría de nadie · la red dice quién reúne · el devocional no se audita.
- **22-sep** · Los encargados quedaron VIVOS · **«✅ Deployment successful» en un PR NO es fusionado** · la vista previa apunta a la base real.
- **21-sep** · **Cambiar el líder de un grupo y poner encargados** · 7 grupos tenían la pareja metida en el NOMBRE · `coLeaderIds` obligatorio a propósito.
- **21-sep** · El calendario semanal quedó VIVO · **la huella de un trabajo de servidor es el CSS**.
- **19-sep** · **Calendario semanal de los grupos** · reparto en columnas · dos que se tocan no se cruzan · la franja de horas se calcula.
- **18-sep** · El punto en el mapa quedó VIVO · **pedir un archivo que solo existe en el build nuevo SÍ prueba que está**.
- **18-sep** · **Ubicar el grupo en el mapa con el pin** · Leaflet, no Google (clave con facturación) · el pin va clavado en el centro · media coordenada no ubica nada.
- **17-sep** · Hora, lugar y calendario VIVOS · la migración corre al empezar el build y el worker se activa al terminarlo.
- **17-sep** · **Hora, lugar y calendario `.ics`** · la hora es TEXTO «HH:mm» · `TZID` con su `VTIMEZONE` · `RRULE` · el token es una credencial · escapar y plegar a 75 OCTETOS.
- **16-sep** · **Vistas por perfil**: cada menú se enciende desde Administración · el defecto no puede mirar solo el rol (10 consolidadores lo habrían perdido).
- **16-sep** · Permiso «ve todos los grupos» VIVO.
- **16-sep** · ⚠️ **La contraseña de un pastor se cambió CINCO veces en una hora** · mirar `last_sign_in_at` ANTES de tocar la contraseña · `auth.users` es `timestamptz`.
- **16-sep** · Permiso nuevo **«ve todos los grupos» (solo mirar)** para el líder de intercesión · separar «ver» de «administrar».
- **12-sep** · «Actividad del día» con calendario y rango · **los seis contadores se calculaban sobre una lista recortada** y ya iban a mentir.
- **12-sep** · ⚠️ **TUMBÉ EL TABLERO EN PRODUCCIÓN**: una constante en un archivo `"use server"` · los tres chequeos en verde · **nació el guardián `use-server.test.ts`**.
- **12-sep** · Un administrador puede **devolver una tarjeta a cualquier columna** · el plazo se reinicia · no se inventa ninguna llamada.
- **12-sep** · Alpha y Casa de Fe: cada líder ve los suyos y los de su rama · ⚠️ **`!promesa` es siempre `false`**: dos guardias quedaron abiertos y `tsc` no lo vio.
- **11-sep** · **La vista de TODA la iglesia deja de ser del rol PASTOR** · el daño no era el título, eran los indicadores.
- **11-sep** · «Mi red» pasa a mostrar la rama **EN CASCADA** · `WITH RECURSIVE` · los 193 pares comprobados en los dos sentidos.
- **11-sep** · Mateo Tabares limpiado, igual a los otros seis.
- **11-sep** · Las 23 cuentas del equipo con el hito OPERACIÓN 72 en curso (listado).
- **11-sep** · El tablero de Operación 72 **deja de aparecerle a los pastores** · «Registrar persona» estaba en el mismo bloque del menú.
- **11-sep** · ⚠️ Hallazgo abierto: 23 cuentas con el hito OPERACIÓN 72 que **no se puede completar nunca**.
- **11-sep** · **Las 7 «visitas» del 9-sep no eran visitas** · la evidencia estaba en las observaciones · **leer la observación antes de teorizar**.
- **11-sep** · El PR #81 entró completo y las dos migraciones corrieron.
- **11-sep** · ⚠️ **SEGUNDA vez que un merge se lleva solo parte** · la receta `origin/main..origin/<rama>` · no abrir el PR hasta tenerlo todo empujado.
- **11-sep** · **Atajo «ya lleva proceso» → LISTA PARA ENTREGA** · columna propia `prior_process_note`, porque `detail` lo reescribe la acción siguiente.
- **11-sep** · **Deshacer una visita agendada a la persona equivocada** · se ANULA, no se borra · los cinco sitios que hay que filtrar · vuelve a CONTACTADA.
- **11-sep** · El campo «Hora visita» de HighLevel quedó vivo · cómo comprobarlo sin entrar al panel · `GET /forms/` NO sirve.
- **11-sep** · ⚠️ **QUINTA TRAMPA DE FECHAS**: `datetime-local` manda sin zona y el servidor es UTC → **cinco horas** · nace `momentoDesdeCampo`.
- **11-sep** · ⚠️ **Las acciones guardaban bien pero la pantalla no se repintaba** · `revalidatePath` no basta: **`router.refresh()`**.
- **11-sep** · ⚠️ El despliegue SÍ entraba y **mi prueba daba falso negativo** (comparar nombres de paquete no sirve).
- **11-sep** · Cambiar la fecha u hora de una visita: **«se movió» apila, «estaba mal escrita» corrige en su sitio**.
- **11-sep** · Las 9 visitas a mediodía corregidas a mano · **la hora en prosa trae rangos y no se puede automatizar** · hay que tocar `detail` también.
- **10-sep** · Reprogramar una visita que no se pudo cumplir · lo pactado se apila, no se pisa.
- **10-sep** · Hora de la visita y **VISITA PENDIENTE ordenada por fecha de visita** · el truco del `CASE` con `row_number()`.
- **9-sep** · **«Asistentes de la iglesia»**: el TERCER desenlace de Operación 72 · el indicador que manda es «nadie les habla hace 90 días».
- **8-sep** · «LLAMADAS» en el informe pasa a contar **marcaciones** (decisión del usuario pese a mi objeción).
- **8-sep** · ⚠️ El despliegue se quedó atascado · cómo comprobarlo cuando el CSS no sirve de huella.
- **8-sep** · **Un día significa lo mismo en TODAS las pantallas** · nacen `momentoCorto/Largo` y `diaCorto/Largo` · 113 de 428 registros se veían un día adelante.
- **8-sep** · ⚠️ **CUARTA TRAMPA DE SQL**: `AT TIME ZONE 'America/Bogota'` a secas **SUMA** 5 h · la gráfica decía 7 y el tile 18.
- **7-sep** · «Mi red» y «Árbol» pasan a ser **UNA sola pantalla** · los indicadores salen siempre de `cargarRed`.
- **7-sep** · El formulario de liderazgo reconoce también por **correo + nacimiento** (6 correos repetidos, 0 pares con los dos datos).
- **7-sep** · **Cada cosa declarada se confirma por separado** · los hitos ya NO se aplican solos · ⚠️ **escribí sin querer en producción: `BEGIN … ROLLBACK` en la MISMA llamada**.
- **7-sep** · El informe se quedó **sin «modos»**: es un calendario y ya.
- **7-sep** · Informe con **rango libre** y comparación automática · meses completos se corren por meses, lo demás por días.
- **7-sep** · **Menos viajes a la base en el tablero**: de ~15 a 6 · `row_number() OVER (PARTITION BY status)`.
- **7-sep** · **Índices de consulta** (9) · y el diagnóstico honesto: **no eran el cuello de botella**, era la latencia por viaje.
- **7-sep** · **Informe de la plataforma** · **la semana va de VIERNES a VIERNES** y por qué · tres trampas de SQL que `tsc` no ve.
- **7-sep** · ⚠️ La llave maestra no se podía guardar: **Cloudflare limita PBKDF2 a 100 000 iteraciones** por llamada.
- **7-sep** · Generador de claves en los tres sitios que faltaban.
- **7-sep** · **Llave maestra**: entrar a cualquier perfil con su correo · magic link + `verifyOtp` · solo el administrador principal la configura.
- **7-sep** · **Autorización de bajas**: nadie sale sin que un administrador lo apruebe · pedir la baja no saca a la persona del tablero.
- **7-sep** · La «hora de llamada» del CRM **se estaba tirando a la basura** · la clave no casaba · 76 personas recuperadas.
- **6-sep** · El id de HighLevel de Nora Bonilla **mal por DOS caracteres** (`I` por `l`) · cómo validar todos los ids · el rechazo era invisible y ahora se audita.
- **6-sep** · ⚠️ **Se rompió `main`**: squash sobre historia fusionada **duplica código** · y **`tsc` no basta, hay que correr `cf:build`** · nace `liderazgo-catalogo.ts`.
- **5-sep** · El formulario de liderazgo ahora **sí escribe en HighLevel** · `upsert` para no duplicar.
- **4-sep** · **Consolidador: sincronización de DOBLE VÍA con HighLevel** · el eco se corta con una sola regla · `dateUpdated` NO dice cuándo se asignó.
- **4-sep** · Auditoría de las llamadas del día: **6 personas en la columna equivocada** por la ventana del secreto.
- **4-sep** · `HIGHLEVEL_WEBHOOK_SECRET` **rotado** · **cómo auditar una pérdida de envíos** cruzando `/forms/submissions` con `audit_log`.
- **4-sep** · **Los tres formularios quedaron vivos** · cómo verificar un secreto sin exponerlo (401 vs 404).
- **4-sep** · El formulario del consolidador **no movía nada**: `MULTIPLE_OPTIONS` llega como arreglo · anti-duplicados sin fecha.
- **4-sep** · Recorrido de Operación 72 revisado punta a punta · 35 personas corregidas a SEGUIMIENTO · las 184 del import **se quedan** (decisión).
- **4-sep** · Visitas desde el CRM vivas · **tres trampas**: nombres de formulario casi idénticos, workflow en `draft`, URL equivocada.
- **4-sep** · **Migraciones automáticas vivas** · el «Build command» del panel debe ser `npm run cf:build` · el secreto de build es DISTINTO del de runtime.
- **4-sep** · Verificación de estado · si `app_migration` no existe, el script nunca arrancó · el incidente del secreto borrado.
- **3-sep** · **Pantalla «Actividad del día»** · toda acción nueva necesita su `case` en `actividad.ts` · copia de cada correo (`email_sent`).
- **3-sep** · **Correo de entrega a mentor** · las notas pastorales NO van en el correo (decisión del usuario).
- **3-sep** · **Registro interno «solo la ficha»** (sin Operación 72), para el equipo.
- **3-sep** · ⚠️ «Database error loading user»: 12 cuentas con `NULL` donde GoTrue exige `''` · **nunca insertar usuarios por SQL**.
- **3-sep** · Tarjetas de Operación 72 explícitas · baja desde el tablero · **webhook `/visita`** · el texto «bienvenida por WhatsApp» era fijo y FALSO.
- **3-sep** · **El correo del sistema por fin funciona** (nunca había enviado uno) · ⚠️ **`wrangler deploy` REEMPLAZA las variables de texto**: van en `wrangler.jsonc`.
- **3-sep** · Cuatro ajustes de producto · **ningún dato de la persona se oculta** · filtros en el tablero · nace el estado **SEGUIMIENTO**.
- **3-sep** · **Ser mentor pasa a ser un permiso acumulable** (`can_mentor`) · los helpers de `auth.ts` como fuente única.
- **3-sep** · **Regla del recorrido**: al pasar a FORTALECER la persona deja de ser de consolidación y la carga baja · el cupo 24 es solo de mentoría.
- **3-sep** · Consolidadores: lista completa y datos corregidos · ⚠️ **un INNER JOIN con `person` OCULTA a los que no tienen ficha**.
- **3-sep** · **Registros de HighLevel vivos** · los merge-tags sin resolver (`{{...}}`) y la palabra literal `"null"`.
- **1-sep** · **Hora Colombia en toda la UI** · nace `ZONA_HORARIA` · no aplicarla a campos de solo-fecha.
- **1-sep** · Registros por webhook con **500**: la transacción pasaba del timeout de 5 s de Prisma.
- **1-sep** · Tablero de llamadas vivo y probado punta a punta.
- **1-sep** · Deploy del tablero activo · **todo webhook público nuevo va en `RUTAS_PUBLICAS`**.
- **1-sep** · Creado este `CLAUDE.md`.
