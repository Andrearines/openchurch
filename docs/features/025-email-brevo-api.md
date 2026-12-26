# F-25 — Envío de correo por la API HTTP de Brevo con API key

- **Estado:** Implementada el 2026-12-26 (`T-252`…`T-255`), pendiente de revisión; sin `git commit`. Incluye planificación y entrega.
- **Numeración comprobada (2026-12-26):** última historia usada `US-060` (`docs/features/024-despliegue-produccion-vm.md`), última tarea `T-251`, última decisión `D-116`, último documento de feature `024`, último supuesto `Q-031`. Esta historia usa **`US-061`**, **`T-252`…`T-255`**, el documento **`025`**, la decisión **`D-117`** y el supuesto **`Q-032`**. `F-LEGAL` sigue siendo la última funcionalidad y no bloquea.
- **Objetivo:** responder a la petición del usuario: «la api-key de bravo [Brevo], me pide las contraseñas de los servicios y hace la configuración completa», confirmado: **API key** de Brevo. El envío de invitaciones debe usar la **API HTTP de Brevo** (`BREVO_API_KEY`) en lugar de (o como prioridad sobre) el actual SMTP relay con nodemailer; el script de despliegue debe pedir la API key (oculta) en vez de las credenciales SMTP.

## Diagnóstico (solo lectura, 2026-12-26)

- `src/features/users/data/mailer.ts` solo implementa SMTP con `nodemailer`: `smtpConfigFromEnv()` lee `SMTP_HOST`, `SMTP_PORT` (default `587`), `SMTP_USER`, `SMTP_PASS` y `SMTP_FROM`; sin `SMTP_HOST` o `SMTP_FROM` devuelve `null` (correo desactivado). `NodemailerMailer` crea el transporte en cada envío y usa `from`/`to`/`subject`/`text`. `isSmtpConfigured()` se exporta pero **no tiene ningún llamador de producción** (solo `mailer.test.ts`); el único punto de conexión real es `mailerFromEnv()` en `src/features/users/actions/user-actions.ts` (línea 83), pasado a `inviteUser`.
- `inviteUser` (`src/features/users/application/invite-user.ts`) ya es independiente del transporte: con `mailer: null` crea la invitación y devuelve `{ emailSent: false, emailError: null }`; si `mailer.send()` lanza, deja la invitación `pending`, devuelve el enlace copiable y `emailError = 'No se pudo enviar el correo. Comparte el enlace manualmente.'` (sin secretos). No hace falta tocar `invite-user.ts` ni `user-actions.ts` si se conserva el contrato `Mailer`/`mailerFromEnv()`.
- `docker-compose.yml` (`app.environment`, líneas 78-82) inyecta las cinco `SMTP_*` con `${VAR:-}`; no existe `BREVO_API_KEY`. Puertos `8000:3000`, `${RUSTFS_S3_PORT:-9000}:9000` y `${RUSTFS_CONSOLE_PORT:-9001}:9001` intactos.
- `scripts/deploy.sh` pide `POSTGRES_PASSWORD`, `RUSTFS_ACCESS_KEY_ID`, `RUSTFS_SECRET_ACCESS_KEY`, exporta `SMTP_HOST=smtp-relay.brevo.com` por defecto y pide `SMTP_USER` y `SMTP_FROM` visibles y `SMTP_PASS` oculto (`ask_required` con `read -r -s` para secretos y `read -r` para visibles). Guarda solo lo introducido en `$ENV_FILE` (`%q`, `chmod 600`) y este comportamiento se conserva.
- `.env.example`, `README.md` (sección «Configuración de correo (Brevo SMTP relay)» y despliegue) y la copia de `UsersPanel` («...por correo si configuraste SMTP») hablan solo de SMTP relay.
- Tests que dependen del contrato: `src/features/users/data/__tests__/mailer.test.ts` (SMTP, `isSmtpConfigured`, `smtpConfigFromEnv`, `NodemailerMailer`), `src/features/users/__tests__/docker-compose-smtp.test.ts` (exige las cinco `SMTP_*` en `app`; **no se modifica**), `src/test/infrastructure/deploy-script.test.ts` (fixtures y prompts de `SMTP_HOST/USER/PASS/FROM`), `src/test/infrastructure/docker-compose-production.test.ts` (comprueba las cinco `SMTP_*` y defaults). `src/features/users/__tests__/fixtures.ts`, `invite-user.test.ts`, `user-actions.test.ts` y `delete-invitation-action.test.ts` usan solo el contrato `Mailer` y mensajes «sin secretos» (no requieren cambios salvo el añadido de `invite-user.test.ts` indicado en los tests).

## Decisiones de diseño (`D-117`)

### 1. Adaptador Brevo API en `src/features/users/data/mailer.ts`

- **Una sola dependencia de red:** `fetch` global de Node 22 (ya presente en la imagen de Next 16). **Sin dependencias nuevas** y sin SDK de Brevo. `nodemailer` se conserva para el fallback SMTP y sigue autorizado.
- **Petición:** `POST https://api.brevo.com/v3/smtp/email` con cabeceras `api-key: <BREVO_API_KEY>`, `content-type: application/json`, `accept: application/json` y cuerpo JSON:
  ```json
  {
    "sender": { "email": "<SMTP_FROM>" },
    "to": [{ "email": "<destinatario>" }],
    "subject": "<asunto>",
    "textContent": "<texto plano>"
  }
  ```
  Se usa `sender`/`to` como objetos `{ email }` (formato v3 de Brevo) y `textContent` (texto llano; no HTML ni `htmlContent`). No se añade copia/CC/BCC ni adjuntos.
- **Remitente:** se **mantiene el nombre `SMTP_FROM`** (no se introduce `BREVO_FROM` ni otra variable) como **dirección de correo** del remitente. Decisión: **solo email, sin nombre visible** (`sender: { email }`); no se reenvía un `Nombre <correo>` ni se añade `sender.name` en esta historia. Para ser remitente de Brevo la dirección debe ser un correo válido (`/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/`, sin espacios ni `<>` tras `trim`); si `SMTP_FROM` no cumple, la configuración Brevo es nula (no se envía una petición inválida). `smtpConfigFromEnv()` no cambia su validación actual (solo no vacío) para no romper a quien ya usa SMTP.
- **Configuración (`brevoConfigFromEnv(): BrevoConfig | null`):** `{ apiKey, from }` si `BREVO_API_KEY` (con `trim`) no está vacía **y** `SMTP_FROM` es un correo válido. El tipo `BrevoConfig` y la clase `BrevoApiMailer implements Mailer` se exportan para tests conectados.
- **Precedencia (`mailerFromEnv()`):**
  1. Si `brevoConfigFromEnv()` no es null → `new BrevoApiMailer(config)` (la API key tiene prioridad aunque también haya `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`).
  2. Si no, si `smtpConfigFromEnv()` no es null → `new NodemailerMailer(config)` (**fallback SMTP intacto**, mismas cinco variables y comportamiento actual).
  3. Si ninguno → `null` (correo desactivado; las invitaciones solo muestran el enlace copiable).
- **`isSmtpConfigured()` → `isEmailConfigured()`:** se generaliza el nombre a `isEmailConfigured()` = `brevoConfigFromEnv() !== null || smtpConfigFromEnv() !== null`. Como no hay llamadores de producción de `isSmtpConfigured()`, se **sustituye** (no se conserva un alias muerto) y se actualiza `mailer.test.ts`. `smtpConfigFromEnv()`, `NodemailerMailer` y `SmtpConfig` se conservan.
- **Timeout:** `AbortSignal.timeout(10_000)` (`BREVO_TIMEOUT_MS = 10_000`) en el `fetch` para que una red colgada no bloquee la acción de invitar indefinidamente; es estándar de Node 22 y no requiere dependencias. No se reintenta ni se hace cola: best-effort como hasta ahora.
- **Errores sin secretos:** cualquier fallo de red, timeout (`AbortError`/`TimeoutError`) o respuesta HTTP no-2xx (p. ej. 401, 500) lanza **un único error genérico en español**: `No se pudo enviar el correo con la API de Brevo.` Nunca se incluye la API key, cabeceras, cuerpo/respuesta de Brevo, causa original ni `message` del error subyacente. No se registra nada en consola. `inviteUser` sigue capturando cualquier error del mailer y devolviendo `emailError = 'No se pudo enviar el correo. Comparte el enlace manualmente.'` con la invitación persistida y el enlace visible. El HTTP 2xx (p. ej. 201) resuelve `void`; no se interpreta el cuerpo de la respuesta.
- **Copia UI:** en `src/features/users/presentation/users-panel.tsx` se cambia la descripción «...por correo si configuraste SMTP.» por «...por correo si configuraste el correo.» (deja de nombrar SMTP como única vía). No cambia ninguna aserción existente.

### 2. `docker-compose.yml`

- En `app.environment`, añadir **solo** la línea opcional:
  ```yaml
  BREVO_API_KEY: ${BREVO_API_KEY:-}
  ```
  (junto a las `SMTP_*`; no es obligatoria para que el compose arranque porque el correo es opcional).
- **Intactas:** las cinco líneas `SMTP_*` actuales (`SMTP_HOST`, `SMTP_PORT` 587, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) —necesarias para el fallback SMTP y para que `docker-compose-smtp.test.ts` siga en verde sin tocarlo—, `DATABASE_URL` derivada, `POSTGRES_*`, RustFS, healthchecks, volúmenes, `restart`, `depends_on`, `rustfs-init` y los puertos `8000:3000`, `${RUSTFS_S3_PORT:-9000}:9000`, `${RUSTFS_CONSOLE_PORT:-9001}:9001`.

### 3. `scripts/deploy.sh`

- **Prompts nuevos (mismo orden tras RustFS):**
  1. `POSTGRES_PASSWORD` — «Contraseña de PostgreSQL» — **oculto** (`read -r -s`) — sin cambios.
  2. `RUSTFS_ACCESS_KEY_ID` — «Clave de acceso de RustFS» — **oculto** — sin cambios.
  3. `RUSTFS_SECRET_ACCESS_KEY` — «Clave secreta de RustFS» — **oculto** — sin cambios.
  4. **`BREVO_API_KEY`** — «Clave API de Brevo (API key)» — **oculto** (`read -r -s`).
  5. **`SMTP_FROM`** — «Remitente verificado (SMTP_FROM)» — **visible** (`read -r`, no es secreto; es el correo remitente de Brevo).
- **Campos eliminados del script:** dejan de pedirse `SMTP_HOST`, `SMTP_USER` y `SMTP_PASS`, y se elimina el bloque que exportaba `SMTP_HOST=smtp-relay.brevo.com` por defecto y lo añadía a `PROMPTED_VARS` (ya no aplica a la API HTTP). **No se añade** `SMTP_PORT`, `BREVO_FROM` ni otras variables. Quien quiera el fallback SMTP puede definir las cinco `SMTP_*` manualmente en el archivo de entorno/entorno exportado; el compose las sigue inyectando.
- **Sin cambios:** `ask_required` (salta variables existentes con «Usando \<VAR\> del entorno del servidor.», pide solo lo que falte, aborta si vacío o EOF, nunca imprime valores), carga de `$ENV_FILE` (`OPENCHURCH_ENV_FILE`/`/etc/openchurch/openchurch.env`, permisos `*00`), oferta de guardado solo de lo introducido con `printf '%s=%q\n'` (`chmod 600`, `umask 077`, sin `.env` en el repo), validaciones de raíz/Docker/Compose/daemon, aviso `./.env`, `docker compose up -d --build`, `ps`, `logs app --tail=40` y mensaje `logs -f app`; sin `down`, volúmenes, proxy, firewall ni VM.

### 4. `.env.example` y `README.md`

- `.env.example`: sección de correo reescrita: **Brevo API key (recomendado)** con `BREVO_API_KEY=""` y `SMTP_FROM=""` explicando que la API key se envía como cabecera `api-key` a `https://api.brevo.com/v3/smtp/email` y que `SMTP_FROM` es el remitente verificado; sección opcional de **fallback SMTP** con las cinco `SMTP_*` (para quien prefiera SMTP relay; ya no las pide el script). Se mantiene la nota de que sin correo configurado la app muestra el enlace copiable y que el compose deriva `DATABASE_URL`.
- `README.md`: actualizar la tabla de funcionalidades/stack si menciona «correo SMTP opcional» (puede decir «correo con la API de Brevo (opcional)»), la lista de variables de despliegue (Brevo API: `BREVO_API_KEY` oculta + `SMTP_FROM` visible; el script ya no pide credenciales SMTP), la sección «Configuración de correo» renombrada a **Brevo API (API key)** con el ejemplo `BREVO_API_KEY="tu-api-key-de-brevo"` y `SMTP_FROM="remitente-verificado@example.org"`, explicando la precedencia (API key → si no, SMTP → si nada, enlace copiable) y el fallback SMTP opcional. Conservar el resto de la guía de despliegue y backups.

## `US-061` — Enviar invitaciones por la API HTTP de Brevo con API key y pedirla oculta en el despliegue

> **Como** administrador de OpenChurch, **quiero** que las invitaciones se envíen con la **API key de Brevo** por su API HTTP y que el script de despliegue me pida esa clave de forma oculta (en lugar de las credenciales SMTP), **para** configurar el correo de forma más simple y segura, conservando el enlace copiable y el respaldo SMTP si lo necesito.

- **Usabilidad al terminar:**
  - Al ejecutar `./scripts/deploy.sh` en la VM, el script pide de forma oculta `POSTGRES_PASSWORD`, las dos claves de RustFS y `BREVO_API_KEY` («Clave API de Brevo (API key)»), y de forma visible `SMTP_FROM` («Remitente verificado (SMTP_FROM)»); si ya están en el entorno/archivo, no pregunta. Al aceptar, guarda solo lo introducido en `/etc/openchurch/openchurch.env` (`chmod 600`).
  - Con `BREVO_API_KEY` y `SMTP_FROM` definidos en el entorno del servidor, las invitaciones creadas en `/admin/usuarios` se envían por la API HTTP de Brevo (`POST https://api.brevo.com/v3/smtp/email`) y el usuario ve «Invitación enviada por correo.».
  - Si Brevo falla (red, timeout, 401/500), la invitación queda `pending`, el enlace copiable sigue visible y el mensaje es genérico sin exponer la API key.
  - Sin `BREVO_API_KEY` pero con `SMTP_HOST`/`SMTP_FROM` (y resto de `SMTP_*`), se sigue usando el SMTP actual sin cambios. Sin nada configurado, solo se muestra el enlace copiable.
  - `docker-compose.yml` pasa `BREVO_API_KEY` al servicio `app` (opcional) sin alterar puertos ni las cinco `SMTP_*`.

### Criterios de aceptación

1. **Adaptador Brevo API real**
   - **Dado** `BrevoApiMailer` con `{ apiKey: 'xkeysib-secreta', from: 'hola@gracia.org' }`, **cuando** se llama `send({ to: 'maria@gracia.org', subject: 'Tu invitación', text: 'Enlace' })` con `fetch` stubbeado devolviendo `ok: true` (201), **entonces** `fetch` se llama una vez con URL `https://api.brevo.com/v3/smtp/email`, método `POST`, cabeceras `api-key: xkeysib-secreta`, `content-type: application/json` (y `accept: application/json`), cuerpo JSON parseable con `sender: { email: 'hola@gracia.org' }`, `to: [{ email: 'maria@gracia.org' }]`, `subject: 'Tu invitación'`, `textContent: 'Enlace'` (sin `htmlContent`), y la promesa resuelve.
   - **Dado** que Brevo responde HTTP 401 o 500, **cuando** se envía, **entonces** la promesa rechaza con el mensaje fijo `No se pudo enviar el correo con la API de Brevo.` que no contiene la API key, el cuerpo de la respuesta ni detalles internos.
   - **Dado** que `fetch` rechaza por red caída o timeout, **cuando** se envía, **entonces** rechaza con el mismo mensaje genérico sin la API key ni la causa original.
   - **Dado** `BREVO_API_KEY` vacía o solo espacios, o `SMTP_FROM` ausente/no es un correo válido, **cuando** se evalúa `brevoConfigFromEnv()` / `isEmailConfigured()`, **entonces** la configuración Brevo es `null` y no se intenta ninguna petición HTTP por Brevo.
   - **Dado** `BREVO_API_KEY` definida y `SMTP_FROM` válido, **cuando** se llama `mailerFromEnv()`, **entonces** devuelve una instancia de `BrevoApiMailer` aunque también existan `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` (precedencia de la API key).
   - **Dado** `SMTP_HOST` y `SMTP_FROM` definidos sin `BREVO_API_KEY`, **cuando** se llama `mailerFromEnv()`, **entonces** devuelve una instancia de `NodemailerMailer` y `send()` usa nodemailer con la configuración SMTP actual (fallback intacto; `secure` solo en 465, `auth` solo con usuario y contraseña).
   - **Dado** que no hay ni Brevo ni SMTP configurados, **cuando** se llama `mailerFromEnv()`, **entonces** devuelve `null` y `isEmailConfigured()` es `false`.
   - **Dado** el módulo `mailer.ts`, **cuando** se revisa, **entonces** exporta `isEmailConfigured()` (sin `isSmtpConfigured`), `brevoConfigFromEnv`, `BrevoApiMailer`, `smtpConfigFromEnv`, `NodemailerMailer`, `mailerFromEnv` y no hay dependencias nuevas en `package.json`/lock.

2. **Invitaciones conectadas al nuevo envío**
   - **Dado** `inviteUser` con un `BrevoApiMailer` real y `fetch` rechazando, **cuando** se invita, **entonces** la invitación queda `pending` en el repositorio, se devuelve `link`, `emailSent: false` y `emailError` genérico que no contiene la API key ni `BREVO_API_KEY`.
   - **Dado** `inviteUser` con un `BrevoApiMailer` real y `fetch` en 201, **cuando** se invita, **entonces** `emailSent: true`, `emailError: null` y el cuerpo enviado contiene el enlace de invitación en `textContent`.
   - **Dado** el resto de tests de invitaciones (`user-actions.test.ts`, `users-refresh-navigation.test.tsx`, `fixtures.ts`, `delete-invitation-action.test.ts`), **cuando** se ejecutan, **entonces** siguen en verde sin debilitar aserciones.

3. **Compose con `BREVO_API_KEY` opcional**
   - **Dado** `docker-compose.yml`, **cuando** se inspecciona el servicio `app`, **entonces** contiene `BREVO_API_KEY: ${BREVO_API_KEY:-}` exactamente una vez.
   - **Dado** el mismo compose, **cuando** se revisa, **entonces** conserva intactas las cinco líneas `SMTP_*` (`SMTP_HOST: ${SMTP_HOST:-}`, `SMTP_PORT: ${SMTP_PORT:-587}`, `SMTP_USER: ${SMTP_USER:-}`, `SMTP_PASS: ${SMTP_PASS:-}`, `SMTP_FROM: ${SMTP_FROM:-}`), `DATABASE_URL` derivada, `POSTGRES_*`, RustFS, volúmenes, healthchecks, `restart: unless-stopped`, `depends_on` y los puertos `8000:3000`, `${RUSTFS_S3_PORT:-9000}:9000`, `${RUSTFS_CONSOLE_PORT:-9001}:9001` sin `127.0.0.1`.
   - **Dado** `src/features/users/__tests__/docker-compose-smtp.test.ts` y `src/test/infrastructure/container-startup.test.ts`, **cuando** se ejecutan, **entonces** siguen en verde **sin haber sido modificados**.

4. **Script de despliegue con `BREVO_API_KEY` oculta**
   - **Dado** `scripts/deploy.sh`, **cuando** se inspecciona, **entonces** pide `BREVO_API_KEY` con `read -r -s` (oculto) y `SMTP_FROM` visible, no contiene bloques `ask_required` para `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`, no exporta `smtp-relay.brevo.com`, no usa `set -x`, no imprime valores secretos y no escribe `.env` en el proyecto.
   - **Dado** un archivo de entorno `600` con `POSTGRES_PASSWORD`, `RUSTFS_ACCESS_KEY_ID`, `RUSTFS_SECRET_ACCESS_KEY`, `BREVO_API_KEY` y `SMTP_FROM`, **cuando** se ejecuta el script con stdin cerrado, **entonces** termina 0 sin preguntar, informa «Usando \<VAR\> del entorno del servidor.» para esas variables y llama a Docker en el orden actual; ningún valor secreto aparece en stdout/stderr.
   - **Dado** un archivo parcial sin las credenciales, **cuando** se introducen por stdin `POSTGRES_PASSWORD`, `RUSTFS_ACCESS_KEY_ID`, `RUSTFS_SECRET_ACCESS_KEY`, `BREVO_API_KEY`, `SMTP_FROM` y `n`, **entonces** el script muestra los prompts «Clave API de Brevo (API key) (BREVO_API_KEY): » y «Remitente verificado (SMTP_FROM) (SMTP_FROM): » (y los de PostgreSQL/RustFS), no muestra la API key ni los otros secretos en salida, exporta los valores al proceso hijo de Docker y no guarda el archivo.
   - **Dado** que se responde `s` a guardar, **cuando** termina la primera ejecución, **entonces** el archivo existe con modo `600` y contiene `POSTGRES_PASSWORD=`, `RUSTFS_ACCESS_KEY_ID=`, `RUSTFS_SECRET_ACCESS_KEY=`, `BREVO_API_KEY=` y `SMTP_FROM=`, y una segunda ejecución con el mismo archivo no pregunta nada; si se responde `n` o hay EOF al guardar, no se crea el archivo.
   - **Dado** una respuesta vacía a `BREVO_API_KEY` o EOF en ese prompt, **cuando** se ejecuta, **entonces** aborta con código ≠ 0 y sin llamar a `docker compose up -d --build`; `SMTP_HOST` no se fija ni se exporta por defecto.

5. **Pruebas reales, documentación y alcance**
   - **Dado** `src/test/infrastructure/deploy-script.test.ts`, `src/test/infrastructure/docker-compose-production.test.ts`, `src/features/users/data/__tests__/mailer.test.ts` y `src/features/users/application/__tests__/invite-user.test.ts`, **cuando** se ejecutan, **entonces** cubren los escenarios anteriores sin depender de red, Docker real ni `/etc/openchurch`; limpian variables de entorno (`BREVO_API_KEY` incluidas) y restauran `fetch` global en `afterEach`.
   - **Dado** el proyecto completo, **cuando** el implementador ejecuta `npx vitest run src/features/users src/test/infrastructure`, `npm run test`, `npm run lint`, `npm run typecheck`, `npm run build` y `bash -n scripts/deploy.sh`, **entonces** todo queda en verde y los resultados reales se registran en este documento y en `memory.md`.
   - **Dado** `.env.example` y `README.md`, **cuando** se revisan, **entonces** documentan `BREVO_API_KEY` + `SMTP_FROM`, la precedencia Brevo API → SMTP fallback → solo enlace copiable, que el script pide la API key oculta y ya no pide `SMTP_HOST/USER/PASS`, y el fallback SMTP opcional; ya no afirman que la API HTTP queda fuera del despliegue.
   - **Dado** el diff final, **entonces** solo se modifican/crean los archivos permitidos abajo; sin `git commit`, sin tocar `Dockerfile`, `scripts/start.sh`, `prisma/**`, `invite-user.ts`, `user-actions.ts`, `package.json`/lock ni `F-LEGAL`.

### Tareas

- `[x]` **`T-252`** — Implementar el adaptador Brevo API en `src/features/users/data/mailer.ts` según `D-117`:
  - Exportar `BrevoConfig`, `brevoConfigFromEnv()`, `BREVO_TIMEOUT_MS = 10_000` y `BrevoApiMailer implements Mailer` con `fetch` global a `https://api.brevo.com/v3/smtp/email`, cabeceras `api-key`, `content-type: application/json`, `accept: application/json`, cuerpo `{ sender: { email }, to: [{ email }], subject, textContent }` y `signal: AbortSignal.timeout(BREVO_TIMEOUT_MS)`; en cualquier error de red/timeout o respuesta no-2xx lanzar `new Error('No se pudo enviar el correo con la API de Brevo.')` sin incluir clave, respuesta, causa ni logs.
  - Validar `BREVO_API_KEY` no vacía (`trim`) y `SMTP_FROM` como correo plano válido; `brevoConfigFromEnv()` devuelve `null` si falta cualquiera.
  - `mailerFromEnv()`: Brevo si está configurado; si no SMTP (`NodemailerMailer` actual); si no `null`. Sustituir `isSmtpConfigured()` por `isEmailConfigured()`; conservar `smtpConfigFromEnv()`, `NodemailerMailer` y `SmtpConfig`.
  - Actualizar la descripción de `UsersPanel` («si configuraste SMTP» → «si configuraste el correo»).

- `[x]` **`T-253`** — Configuración de despliegue:
  - `docker-compose.yml`: añadir `BREVO_API_KEY: ${BREVO_API_KEY:-}` en `app.environment`, sin tocar las cinco `SMTP_*`, puertos ni el resto.
  - `scripts/deploy.sh`: sustituir los prompts SMTP por `ask_required BREVO_API_KEY "Clave API de Brevo (API key)" hidden` y `ask_required SMTP_FROM "Remitente verificado (SMTP_FROM)" plain`; eliminar el bloque de `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_USER` y `SMTP_PASS`. Conservar intacta la lógica `ask_required`, de carga de `$ENV_FILE` y de guardado.

- `[x]` **`T-254`** — Tests honestos y documentación:
  - `src/features/users/data/__tests__/mailer.test.ts`: reescribir/ampliar para cubrir Brevo API (URL/método/cabeceras/cuerpo y éxito), HTTP 401/500, red caída/timeout con error genérico sin clave, `brevoConfigFromEnv` (clave vacía o `SMTP_FROM` inválido → null), precedencia Brevo sobre SMTP, fallback SMTP con nodemailer, `mailerFromEnv() === null` si nada configurado, `isEmailConfigured()` y limpieza de `BREVO_API_KEY` + `SMTP_*` y `fetch` global en `afterEach`. No debilitar las pruebas SMTP existentes.
  - `src/features/users/application/__tests__/invite-user.test.ts`: añadir pruebas conectadas con `BrevoApiMailer` real y `fetch` stubbeado (éxito → `emailSent: true` con enlace en `textContent`; fallo → invitación persistida, enlace, `emailError` genérico sin la API key).
  - `src/test/infrastructure/deploy-script.test.ts`: actualizar fixtures y aserciones a `BREVO_API_KEY` + `SMTP_FROM` (sin `SMTP_HOST/USER/PASS`), incluido prompt oculto de la API key, salto si existe, vacío/EOF, guardar/no guardar y ausencia de secretos en salida.
  - `src/test/infrastructure/docker-compose-production.test.ts`: añadir aserción de `BREVO_API_KEY: ${BREVO_API_KEY:-}` en `app` conservando las existentes de `SMTP_*` y puertos.
  - `.env.example` y `README.md` según la sección 4 de `D-117`; no tocar `docker-compose-smtp.test.ts` ni `container-startup.test.ts`.

- `[x]` **`T-255`** — Compuertas y memoria:
  - Ejecutar `npx vitest run src/features/users src/test/infrastructure`, `npm run test`, `npm run lint`, `npm run typecheck`, `npm run build` y `bash -n scripts/deploy.sh`; registrar resultados reales en este documento. Si `docker compose` está disponible, `docker compose config` con `POSTGRES_PASSWORD`/claves RustFS/`BREVO_API_KEY`/`SMTP_FROM` dummy para confirmar que `BREVO_API_KEY` llega a `app` sin valores reales (y sin variables sensibles debe seguir fallando por `:?`).
  - Actualizar `memory.md` (estado, roadmap `F-25`, `D-117`, `Q-032`, bitácora) y este documento; sin `git commit`.

### Archivos permitidos/esperados

- **Nuevo:**
  - `docs/features/025-email-brevo-api.md` (este documento)
- **Modificados:**
  - `src/features/users/data/mailer.ts`
  - `src/features/users/data/__tests__/mailer.test.ts`
  - `src/features/users/application/__tests__/invite-user.test.ts`
  - `src/features/users/presentation/users-panel.tsx` (solo la descripción «si configuraste SMTP»)
  - `docker-compose.yml` (solo la línea `BREVO_API_KEY: ${BREVO_API_KEY:-}` en `app`)
  - `scripts/deploy.sh`
  - `src/test/infrastructure/deploy-script.test.ts`
  - `src/test/infrastructure/docker-compose-production.test.ts`
  - `.env.example`
  - `README.md`
  - `memory.md`
- **Prohibido tocar:** `Dockerfile`, `scripts/start.sh`, `prisma/**`, `src/features/users/application/invite-user.ts`, `src/features/users/actions/user-actions.ts`, `src/features/users/__tests__/docker-compose-smtp.test.ts`, `src/test/infrastructure/container-startup.test.ts`, `src/test/infrastructure/migration-idempotency.test.ts`, `src/features/users/__tests__/fixtures.ts`, `src/features/users/actions/__tests__/user-actions.test.ts`, `users-refresh-navigation.test.tsx`, `delete-invitation-action.test.ts`, `src/app/**`, `src/components/ui/**`, `package.json`/`package-lock.json`, dependencias, `.gitignore`, `AGENTS.md`, docs históricos (`001`…`024`), `proxy.ts`; sin `git commit`.

### Supuesto registrado (`Q-032`)

- **`Q-032` (US-061):** se usa **`BREVO_API_KEY`** como única variable nueva y se reutiliza **`SMTP_FROM`** como remitente (solo dirección de correo, sin nombre visible). Si `BREVO_API_KEY` está definida y `SMTP_FROM` es válido, la API HTTP de Brevo tiene prioridad; si no, se conserva el fallback SMTP con las cinco `SMTP_*`; si nada está configurado, las invitaciones solo muestran el enlace copiable. El script de despliegue pide la API key oculta y el remitente visible, y deja de pedir `SMTP_HOST/USER/PASS` (el fallback SMTP se configura manualmente en el entorno si se desea). Timeout de envío: 10 s.

### Notas de honestidad para el implementador/revisor

- Esta planificación es solo documental (solo lectura de código; creado este documento y actualizada `memory.md`); no se tocaron `mailer.ts`, `scripts/`, `docker-compose.yml`, tests ni código.
- Los tests de `mailer` deben stubear `fetch` global (`vi.stubGlobal`) y restaurarlo; no deben hacer peticiones reales a Brevo ni usar una API key real. Las aserciones de error deben comprobar que el mensaje no contiene la clave ni el cuerpo de respuesta.
- No requiere migración Prisma ni cambios de schema/permisos: el correo es infraestructura de envío y el contrato `Mailer` no cambia. El fallo de Brevo no revierte la invitación (`D-034` se conserva).
- `F-LEGAL — Privacidad, términos, consentimientos y publicación` sigue siendo la última funcionalidad y no bloquea esta historia.

### Referencias

- Petición del usuario (2026-12-26): «la api-key de bravo [Brevo], me pide las contraseñas de los servicios y hace la configuración completa»; confirmado «api key».
- `src/features/users/data/mailer.ts`, `src/features/users/application/invite-user.ts`, `src/features/users/actions/user-actions.ts`, `src/features/users/presentation/users-panel.tsx`.
- `docker-compose.yml`, `scripts/deploy.sh`, `.env.example`, `README.md`.
- Tests: `src/features/users/data/__tests__/mailer.test.ts`, `src/features/users/application/__tests__/invite-user.test.ts`, `src/features/users/__tests__/docker-compose-smtp.test.ts`, `src/test/infrastructure/deploy-script.test.ts`, `src/test/infrastructure/docker-compose-production.test.ts`.
- `docs/features/024-despliegue-produccion-vm.md` (`D-116`, `Q-031`), `docs/features/002-acceso-roles.md` (`D-034`).
- API HTTP de Brevo (`POST https://api.brevo.com/v3/smtp/email`, cabecera `api-key`).

## Implementación (`US-061`, 2026-12-26, pendiente de revisión)

- **`T-252` aplicado:** `src/features/users/data/mailer.ts` exporta `BrevoConfig`, `BREVO_TIMEOUT_MS = 10_000`, `brevoConfigFromEnv()`, `BrevoApiMailer`, `NodemailerMailer` y `mailerFromEnv()`; sustituye `isSmtpConfigured()` por `isEmailConfigured()`. `BrevoApiMailer` llama a `fetch` global con `POST https://api.brevo.com/v3/smtp/email`, cabeceras `api-key`, `content-type: application/json`, `accept: application/json`, cuerpo `{ sender: { email }, to: [{ email }], subject, textContent }` y `AbortSignal.timeout(10_000)`. Cualquier fallo de red/timeout o HTTP no-2xx lanza `Error('No se pudo enviar el correo con la API de Brevo.')` sin clave, respuesta, causa ni logs. `mailerFromEnv()` prioriza Brevo (si `BREVO_API_KEY` trim no vacía y `SMTP_FROM` es correo válido), luego el fallback SMTP actual, luego `null`. `UsersPanel` ahora dice «si configuraste el correo».
- **`T-253` aplicado:** `docker-compose.yml` añade una sola línea `BREVO_API_KEY: ${BREVO_API_KEY:-}` en `app.environment`, conservando intactas las cinco `SMTP_*`, puertos `8000:3000`/`9000`/`9001`, `DATABASE_URL` derivada, volúmenes y healthchecks. `scripts/deploy.sh` pide oculta `BREVO_API_KEY` («Clave API de Brevo (API key)», `read -r -s`) y visible `SMTP_FROM` («Remitente verificado (SMTP_FROM)», `read -r`), y elimina los prompts de `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` y el default `smtp-relay.brevo.com`; conserva `ask_required`, carga de `$ENV_FILE`, guardado `%q`/`chmod 600`, validaciones y despliegue.
- **`T-254` aplicado:** tests actualizados sin borrar casos ni debilitar aserciones: `mailer.test.ts` (petición exacta, `AbortSignal.timeout(10_000)`, éxito 2xx, HTTP 401/500, red/timeout con error genérico sin clave, validación de env, precedencia Brevo, fallback Nodemailer, `null` desactivado y ausencia de `isSmtpConfigured`), `invite-user.test.ts` (conexión real con `BrevoApiMailer` y `fetch` en 201 y fallo), `deploy-script.test.ts` (prompts oculto/visible, ausencia de prompts/defaults SMTP, vacío/EOF de `BREVO_API_KEY`, guardar/no guardar y ausencia de secretos en salida) y `docker-compose-production.test.ts` (una línea `BREVO_API_KEY`). `.env.example` y `README.md` documentan Brevo API + `SMTP_FROM`, precedencia y fallback SMTP opcional manual. `docker-compose-smtp.test.ts`, `container-startup.test.ts` y `migration-idempotency.test.ts` no se modificaron.
- **`T-255` — comandos reales ejecutados:**
  - `npx vitest run src/features/users src/test/infrastructure` → **26 archivos / 183 tests en verde** (`Duration 23.38s`).
  - `npm run test` → **262 archivos / 1478 tests en verde** (`Duration 286.68s`).
  - `npm run lint` → exit 0; `npm run typecheck` → exit 0; `bash -n scripts/deploy.sh` → exit 0.
  - `npm run build` → exit 0 (Next 16.5.3; rutas y `ƒ Proxy (Middleware)` intactas).
  - `docker compose config` con variables dummy → exit 0, muestra `BREVO_API_KEY: dummy-brevo-key`, `SMTP_FROM: dummy@example.org`, `app` publica `8000`→`3000` y RustFS `9000`/`9001`; sin variables → exit 1 con los mensajes `:?` de `POSTGRES_PASSWORD` y claves RustFS.
- **Archivos tocados:** `src/features/users/data/mailer.ts`, `src/features/users/data/__tests__/mailer.test.ts`, `src/features/users/application/__tests__/invite-user.test.ts`, `src/features/users/presentation/users-panel.tsx`, `docker-compose.yml`, `scripts/deploy.sh`, `src/test/infrastructure/deploy-script.test.ts`, `src/test/infrastructure/docker-compose-production.test.ts`, `.env.example`, `README.md`, `docs/features/025-email-brevo-api.md`, `memory.md`. Sin `git commit`. No se tocaron archivos prohibidos ni dependencias.
- **Limitaciones honestas:** el envío se verificó con `fetch` stubbeado, sin petición real a Brevo ni API key real; no hubo despliegue ni TTY real en la VM; la verificación de eco oculto es por contrato estático (`read -r -s`) y pruebas con stdin simulado. Historia **no aprobada**: queda pendiente de revisión del revisor.
