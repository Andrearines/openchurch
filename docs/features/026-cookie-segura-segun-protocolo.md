# F-26 — Cookies de sesión y ámbito según el protocolo real (HTTP/HTTPS)

- **Estado:** Implementada el 2026-12-26 (`US-062`, pendiente de revisión; sin `git commit`).
- **Numeración comprobada (2026-12-26):** última historia usada `US-061` (`docs/features/025-email-brevo-api.md`), última tarea `T-255`, última decisión `D-117`, último documento de feature `025`, último supuesto `Q-032`. Esta historia usa **`US-062`**, **`T-256`…`T-259`**, el documento **`026`**, la decisión **`D-118`** y el supuesto **`Q-033`**.
- **Objetivo:** responder al fallo real reportado por el usuario en la VM (Docker, `NODE_ENV=production`): «cuando me logueo y voy a un lugar me pide otra vez loguearme y no me deja hacer nada, como que la sesión pasa pero se elimina; si llega al dashboard pero luego me sale login». La sesión y el ámbito deben persistir según el **protocolo real de la petición** (HTTP o HTTPS), no según `NODE_ENV`.
- **Alcance:** helper compartido + conexión en `signInAction` y `setActiveScopeAction` + tests + `README.md` + este documento + `memory.md`. **Sin cambios de schema/Prisma, permisos, dependencias, `proxy.ts`, `Dockerfile`, `docker-compose.yml` ni `scripts/**`.** `F-LEGAL` sigue siendo la última funcionalidad y no bloquea.

## Diagnóstico (solo lectura, 2026-12-26)

- **Puntos de escritura de cookies propias en producción (verificado con grep en `src/`):** solo dos archivos.
  1. `src/features/auth/actions/auth-actions.ts:37-43`: `cookieStore.set(SESSION_COOKIE_NAME, ...)` con `secure: process.env.NODE_ENV === 'production'`.
  2. `src/features/shell/actions/set-active-scope-action.ts:29-36,62,105`: `scopeCookieOptions()` con `secure: process.env.NODE_ENV === 'production'` (se usa al fijar la cookie de ámbito y al restaurarla en la compensación).
- **Causa del fallo:** `Dockerfile` fija `ENV NODE_ENV=production` en la imagen final (`runner`). En la VM el acceso suele ser HTTP plano (`http://<IP-VM>:8000`, directo o a través del proxy del host sin cabecera de protocolo). En HTTP el navegador no envía (y no almacena, salvo `localhost`, que no es el caso) cookies con `Secure`: el login crea la sesión en PostgreSQL y redirige a `/admin/panel`, pero la cookie no se conserva; `proxy.ts` no ve sesión y devuelve a `/login` («llega al dashboard pero luego me sale login»). El mismo problema afecta a `openchurch_scope` al cambiar de ámbito.
- **Otros `secure` en `src/`:** `src/features/users/data/mailer.ts` (`secure: port === 465`) es TLS de SMTP/nodemailer, no una cookie; no se toca. `signOutAction` borra la cookie sin fijar atributos `secure`; `proxy.ts` solo lee cookies. No hay más `cookies().set`/`cookieStore.set` en producción.
- **Lectura de cabeceras ya usada en el proyecto:** `src/features/users/actions/user-actions.ts:54-58` usa `headers()` de `next/headers` y `x-forwarded-proto` con fallback `'http'`; hay precedente de mocks de `headers` en tests (`user-actions.test.ts`, `users-refresh-navigation.test.tsx`). Next.js 16.5.3 (memory) expone `headers()` en Server Actions.
- **Tests existentes que fijan el contrato:** `src/features/shell/actions/__tests__/set-active-scope-action.test.ts` espera hoy `secure: false` en dos aserciones (con `NODE_ENV=test`, sin cabeceras). No existe hoy test directo de `auth-actions.ts` (solo mocks de `signInAction` en componentes). `set-active-scope-action.test.ts` mockea `next/headers` solo con `cookies`; al leer `headers()` en la acción habrá que añadirlo al mock (cambio declarado y permitido).
- **Comportamiento esperado por protocolo:** con `X-Forwarded-Proto: https` (proxy TLS) la cookie debe ser `Secure`; en acceso HTTP directo `Secure=false` para que el navegador la guarde y la sesión persista; sin cabeceras de protocolo se asume `false` para no romper el acceso HTTP interno. El proxy del host debe enviar `X-Forwarded-Proto` (Caddy lo hace por defecto; en Nginx se añade `proxy_set_header X-Forwarded-Proto $scheme;`). Para despliegues especiales se ofrece `OPENCHURCH_COOKIE_SECURE`.

## Decisiones de diseño (`D-118`)

### 1. Helper puro `src/lib/http/cookie-secure.ts`

- **Ubicación y dependencias:** `src/lib/http/cookie-secure.ts`, sin importar `next/headers`, Prisma ni nada de UI; solo recibe un lector de cabeceras y un valor de entorno. Se elige `src/lib/` (infraestructura compartida) porque lo usan dos features (`auth` y `shell`) y no es una regla de dominio de autenticación.
- **API exportada:**
  - `export const COOKIE_SECURE_ENV = 'OPENCHURCH_COOKIE_SECURE';`
  - `export function resolveCookieSecure(requestHeaders: { get(name: string): string | null }, envValue: string | undefined = process.env[COOKIE_SECURE_ENV]): boolean`
  - Se lee `process.env` en cada llamada (parámetro por defecto), no al cargar el módulo, para que tests y despliegues puedan cambiarlo en caliente.
- **Regla exacta (en este orden):**
  1. **Override de entorno `OPENCHURCH_COOKIE_SECURE`:** `trim().toLowerCase()`.
     - `'true'` o `'1'` → `true`.
     - `'false'` o `'0'` → `false`.
     - Vacío, ausente o cualquier otro valor → se ignora y se continúa con las cabeceras (no lanza error).
  2. **`X-Forwarded-Proto`:** si existe, se toma el **primer** valor de una posible lista separada por comas, `trim().toLowerCase()`.
     - `'https'` → `true`.
     - `'http'` → `false`.
     - Otro valor o cadena vacía → se continúa.
  3. **`Origin`:** si existe, se extrae el esquema inicial `^([a-z][a-z0-9+.-]*)://` tras `trim().toLowerCase()`.
     - `'https'` → `true`.
     - `'http'` → `false`.
     - Otro/no parseable → se continúa.
  4. **`Referer`:** misma extracción de esquema que `Origin`.
     - `'https'` → `true`; `'http'` → `false`; otro/no parseable → se continúa.
  5. **Por defecto:** `false` (acceso HTTP directo o sin cabeceras; no rompe el acceso interno por IP).
- **Por qué:** el protocolo que ve el navegador es el que decide si acepta una cookie `Secure`; `NODE_ENV=production` no implica TLS. `X-Forwarded-Proto` es la señal explícita del proxy TLS; `Origin`/`Referer` cubren navegadores que envían el origen de la página aunque el proxy no reenvíe la cabecera; el default `false` evita repetir el fallo en accesos HTTP. La cabecera es falsificable por el cliente, pero el peor caso es que el propio cliente se rompa su cookie, sin escalada de privilegios.
- **Uso en las acciones:**
  - En `auth-actions.ts`: importar `headers` de `next/headers` junto a `cookies` y `resolveCookieSecure`; antes de `cookieStore.set(...)` obtener `const requestHeaders = await headers();` y usar `secure: resolveCookieSecure(requestHeaders)`. El resto de atributos (`httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `expires`) no cambian. `signOutAction` no se toca.
  - En `set-active-scope-action.ts`: dentro de `commitActiveScope`, obtener `const requestHeaders = await headers();` una vez y resolver `const secure = resolveCookieSecure(requestHeaders);`. `scopeCookieOptions(secure: boolean)` recibe el booleano y lo usa en el `set` de la cookie y en `restoreScopeCookie(store, previousValue, secure)` para que la compensación conserve el mismo criterio. Toda la lógica de slug, permisos, revalidación, destino y errores permanece intacta.
  - Eliminar por completo `secure: process.env.NODE_ENV === 'production'` de ambos archivos.

### 2. Documentación operativa (`README.md`)

- En la sección de puertos/proxy y en la nota operativa de HTTPS, añadir una nota clara:
  - Si accedes directamente por **HTTP** a `http://<IP-VM>:8000`, la sesión funciona: las cookies se emiten sin `Secure`.
  - Si publicas detrás de un **proxy con TLS**, haz que reenvíe el protocolo real para que las cookies salgan `Secure`. Nginx: `proxy_set_header X-Forwarded-Proto $scheme;` (junto a `Host`/`X-Forwarded-For`). Caddy ya lo envía automáticamente.
  - Variable opcional `OPENCHURCH_COOKIE_SECURE` (`true`/`1` o `false`/`0`): fuerza el atributo `Secure` en todas las cookies de sesión y ámbito, ignorando las cabeceras; útil si el proxy no puede enviar `X-Forwarded-Proto`. Se documenta en `README.md` (no se modifica `.env.example` en esta historia).
  - No cambiar la guía de despliegue ni los comandos existentes; solo añadir el apartado/nota.

### 3. Tests honestos

- **Nuevo `src/lib/http/__tests__/cookie-secure.test.ts`:** unitario y puro con `new Headers(...)`, sin Next ni red:
  - `x-forwarded-proto: https` → `true`; `HTTPS` → `true`; `https, http` → `true` (primer valor); `http` → `false`.
  - Sin `x-forwarded-proto`: `origin: https://iglesia.org` → `true`; `origin: http://iglesia.org` → `false`; solo `referer: https://iglesia.org/p` → `true`; `referer` http → `false`.
  - Precedencia: `x-forwarded-proto: http` con `origin: https://...` → `false`; `x-forwarded-proto: https` con `origin: http://...` → `true`.
  - Sin cabeceras → `false`; con cabeceras irrelevantes/valores inválidos → `false`.
  - Override: env `'true'`/`' TRUE '`/`'1'` → `true` aunque haya `x-forwarded-proto: http` o no haya cabeceras; `'false'`/`'0'` → `false` aunque haya `x-forwarded-proto: https`; vacío/`'quizá'` → se ignora (manda la cabecera o `false`).
  - Caracteres de "no depende de `NODE_ENV`" (por ejemplo, con `NODE_ENV=production` y HTTP sigue siendo `false`).
- **Actualizar `src/features/shell/actions/__tests__/set-active-scope-action.test.ts`:**
  - Añadir al mock de `next/headers` una función `headers` que devuelva `new Headers(...)` configurable (por defecto vacío), manteniendo `cookies` igual.
  - Las dos aserciones existentes `secure: false` y el resto de casos deben seguir pasando **sin debilitar ni borrar ninguna**.
  - Añadir casos: `x-forwarded-proto: https` → `secure: true` en la cookie de ámbito; override `OPENCHURCH_COOKIE_SECURE=false` con https → `secure: false`; override `true` sin cabeceras → `secure: true`; restaurar la cookie tras fallo de revalidación conserva el mismo `secure` resuelto. Limpiar `process.env.OPENCHURCH_COOKIE_SECURE` en `afterEach`.
- **Nuevo `src/features/auth/actions/__tests__/auth-actions.test.ts`:**
  - Mockear `next/headers` (`cookies` y `headers`), `next/navigation` (`redirect` lanza `NEXT_REDIRECT`) y `../../application/sign-in` (devolver `{ status: 'ok', token, expiresAt }` o `{ status: 'invalid' }`), sin tocar Prisma real.
  - Verificar que `signInAction` fija `openchurch_session` con `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `expires` y `secure` resultante: `false` sin cabeceras/HTTP, `true` con `x-forwarded-proto: https`, `false` con `x-forwarded-proto: https` + `OPENCHURCH_COOKIE_SECURE=false`, `true` sin cabeceras + `OPENCHURCH_COOKIE_SECURE=true`.
  - Credenciales inválidas no escriben cookie y devuelven `{ error: INVALID_CREDENTIALS }`; `signOutAction` sigue borrando la cookie sin cambios. Limpiar entorno en `afterEach`.

## `US-062` — La sesión y el ámbito permanecen tras el login según el protocolo real (HTTP/HTTPS)

> **Como** usuario de OpenChurch, **quiero** que mi sesión y el ámbito activo se conserven al navegar por HTTP directo o por HTTPS detrás del proxy, **para** no tener que iniciar sesión de nuevo ni ver cómo se pierde el ámbito después de entrar.

- **Usabilidad al terminar:**
  - En la VM, entrando por `http://<IP-VM>:8000` (sin TLS), tras iniciar sesión en `/login` se llega a `/admin/panel` y la sesión ya no se pierde al cambiar de página; el selector de ámbito guarda la sede elegida.
  - Detrás de un proxy TLS que envía `X-Forwarded-Proto: https` (Caddy por defecto; Nginx con `proxy_set_header X-Forwarded-Proto $scheme;`), la cookie de sesión y la de ámbito salen con `Secure` y siguen funcionando por HTTPS.
  - En despliegues especiales, `OPENCHURCH_COOKIE_SECURE=true` o `false` fuerza el atributo sin depender de cabeceras.

### Criterios de aceptación

1. **Helper `resolveCookieSecure` puro y testeable**
   - **Dado** un `Headers` con `x-forwarded-proto: https`, **cuando** se llama a `resolveCookieSecure(headers)`, **entonces** devuelve `true`.
   - **Dado** `x-forwarded-proto: HTTPS` o `x-forwarded-proto: https, http`, **cuando** se resuelve, **entonces** devuelve `true`; **dado** `x-forwarded-proto: http`, **entonces** devuelve `false`.
   - **Dado** que falta `x-forwarded-proto`, **cuando** `origin` es `https://iglesia.org` → `true`; si `origin` es `http://iglesia.org` → `false`; si no hay `origin` y `referer` es `https://iglesia.org/admin` → `true`; si `referer` es `http://...` → `false`.
   - **Dado** `x-forwarded-proto: http` y `origin: https://iglesia.org`, **cuando** se resuelve, **entonces** devuelve `false` (manda `X-Forwarded-Proto`); **dado** `x-forwarded-proto: https` y `origin: http://...`, **entonces** `true`.
   - **Dado** un `Headers` sin cabeceras de protocolo, **cuando** se resuelve, **entonces** devuelve `false`, incluso con `NODE_ENV=production`.
   - **Dado** `OPENCHURCH_COOKIE_SECURE=true` o `1` (con espacios/mayúsculas), **cuando** se resuelve con `x-forwarded-proto: http` o sin cabeceras, **entonces** devuelve `true`; **dado** `false` o `0`, **entonces** devuelve `false` aunque haya `x-forwarded-proto: https`; **dado** vacío o un valor inválido, **entonces** se ignora y decide la cabecera (o `false`).
   - **Dado** `src/lib/http/cookie-secure.ts`, **cuando** se inspecciona, **entonces** no importa `next/headers`, Prisma, React ni lee `NODE_ENV`.

2. **`signInAction` fija la cookie de sesión según la petición real**
   - **Dado** `signInAction` con credenciales válidas y `headers()` con `x-forwarded-proto: https`, **cuando** se ejecuta, **entonces** llama a `cookieStore.set(SESSION_COOKIE_NAME, token, { httpOnly: true, sameSite: 'lax', secure: true, path: '/', expires })` y redirige a `/admin/panel`.
   - **Dado** acceso HTTP sin cabeceras (o `x-forwarded-proto: http`), **entonces** la cookie se fija con `secure: false` y la sesión se redirige igual.
   - **Dado** `OPENCHURCH_COOKIE_SECURE` definido, **entonces** el override prevalece sobre las cabeceras.
   - **Dado** credenciales inválidas, **entonces** no se escribe cookie y se devuelve `{ error: INVALID_CREDENTIALS }`.
   - **Dado** `src/features/auth/actions/auth-actions.ts`, **cuando** se inspecciona, **entonces** no contiene `secure: process.env.NODE_ENV === 'production'` ni lee `NODE_ENV`.

3. **`setActiveScopeAction` fija y restaura la cookie de ámbito con el mismo criterio**
   - **Dado** el superadmin elige una sede con `headers()` que envía `x-forwarded-proto: https`, **cuando** se ejecuta, **entonces** `store.set(SCOPE_COOKIE_NAME, 'sede-b', { httpOnly: true, sameSite: 'lax', secure: true, path: '/' })`, revalida el layout admin y no redirige.
   - **Dado** acceso HTTP sin cabeceras o `x-forwarded-proto: http`, **entonces** `secure: false`; **dado** override `OPENCHURCH_COOKIE_SECURE`, **entonces** se respeta.
   - **Dado** fallo de revalidación tras fijar la cookie, **cuando** se restaura el valor anterior, **entonces** la cookie restaurada usa el mismo `secure` resuelto para esa petición y se conservan los errores/eventos actuales.
   - **Dado** `src/features/shell/actions/set-active-scope-action.ts`, **cuando** se inspecciona, **entonces** no contiene `secure: process.env.NODE_ENV === 'production'` ni lee `NODE_ENV`.

4. **Tests honestos y compuertas**
   - **Dado** `src/lib/http/__tests__/cookie-secure.test.ts`, `src/features/shell/actions/__tests__/set-active-scope-action.test.ts` y `src/features/auth/actions/__tests__/auth-actions.test.ts`, **cuando** se ejecutan, **entonces** cubren todos los casos anteriores, restauran `process.env.OPENCHURCH_COOKIE_SECURE` en `afterEach` y no debilitan ni eliminan aserciones existentes (las dos de `secure: false` del test de ámbito siguen presentes).
   - **Dado** el implementador, **cuando** ejecuta `npx vitest run src/lib/http src/features/auth/actions src/features/shell/actions`, `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`, **entonces** todo queda en verde y los resultados reales se registran en este documento y en `memory.md`.
   - **Dado** un grep de `secure: process.env.NODE_ENV` en `src/`, **entonces** no quedan coincidencias de cookies (la de `mailer.ts` no es cookie y no aplica).

5. **Documentación y alcance**
   - **Dado** `README.md`, **cuando** se revisa, **entonces** explica que el acceso HTTP directo mantiene la sesión con cookies no-`Secure`, que el proxy TLS debe reenviar `X-Forwarded-Proto` (Nginx `proxy_set_header X-Forwarded-Proto $scheme;`, Caddy automático) y que `OPENCHURCH_COOKIE_SECURE=true|false` permite forzarlo.
   - **Dado** el diff final, **entonces** solo se crean/modifican los archivos permitidos abajo; sin cambios en `proxy.ts`, `Dockerfile`, `docker-compose.yml`, `scripts/**`, `prisma/**`, permisos, dependencias, `package.json`/lock ni tests ajenos; sin `git commit`.

### Tareas

- `[x]` **`T-256`** — Crear `src/lib/http/cookie-secure.ts` según `D-118` (helper puro `resolveCookieSecure` y `COOKIE_SECURE_ENV = 'OPENCHURCH_COOKIE_SECURE'`) y `src/lib/http/__tests__/cookie-secure.test.ts` con todos los casos de cabeceras, precedencia, default, override y no dependencia de `NODE_ENV`.
- `[x]` **`T-257`** — Conectar las acciones al helper:
  - `src/features/auth/actions/auth-actions.ts`: leer `await headers()` y usar `secure: resolveCookieSecure(requestHeaders)` en `signInAction`; sin tocar `signOutAction`.
  - `src/features/shell/actions/set-active-scope-action.ts`: resolver `secure` una vez en `commitActiveScope`, pasar `scopeCookieOptions(secure)` al set y a `restoreScopeCookie`; sin cambiar la lógica de ámbito.
  - Actualizar `src/features/shell/actions/__tests__/set-active-scope-action.test.ts` (añadir `headers` al mock de `next/headers`, conservar todas las aserciones existentes y añadir casos https/override/restauración) y crear `src/features/auth/actions/__tests__/auth-actions.test.ts` (mock de `sign-in`, `cookies`, `headers` y `redirect`, casos http/https/override/inválido/logout).
- `[x]` **`T-258`** — Documentar en `README.md` la nota de proxy/TLS y `OPENCHURCH_COOKIE_SECURE`; actualizar este documento con la implementación y `memory.md` (estado, roadmap `F-26`, `D-118`, `Q-033`, bitácora).
- `[x]` **`T-259`** — Ejecutar las compuertas reales (`npx vitest run src/lib/http src/features/auth/actions src/features/shell/actions`, `npm run test`, `npm run lint`, `npm run typecheck`, `npm run build`) y el grep de comprobación; registrar resultados reales aquí y en `memory.md`; sin `git commit`.

### Archivos permitidos/esperados

- **Nuevos:**
  - `src/lib/http/cookie-secure.ts`
  - `src/lib/http/__tests__/cookie-secure.test.ts`
  - `src/features/auth/actions/__tests__/auth-actions.test.ts`
  - `docs/features/026-cookie-segura-segun-protocolo.md` (este documento)
- **Modificados:**
  - `src/features/auth/actions/auth-actions.ts`
  - `src/features/shell/actions/set-active-scope-action.ts`
  - `src/features/shell/actions/__tests__/set-active-scope-action.test.ts` (solo mock de `headers`, nuevos casos y limpieza de entorno; conservar aserciones existentes)
  - `README.md`
  - `memory.md`
- **Prohibido tocar:** `src/proxy.ts`, `Dockerfile`, `docker-compose.yml`, `.env.example`, `scripts/**`, `prisma/**`, `src/features/auth/{application,data,domain,presentation}/**`, `src/features/shell/{application,domain,presentation}/**`, `src/features/users/**`, cualquier otro test ajeno, `src/app/**`, `src/components/**`, `package.json`/`package-lock.json`, dependencias, `.gitignore`, `AGENTS.md`, docs históricos (`001`…`025`) ni `F-LEGAL`; sin `git commit`.

### Supuesto registrado (`Q-033`)

- **`Q-033` (US-062):** sin cabeceras de protocolo se asume `secure = false` (para no romper el acceso HTTP directo por IP en la VM); `X-Forwarded-Proto` tiene prioridad sobre `Origin` y `Referer`; el override se llama `OPENCHURCH_COOKIE_SECURE` y acepta `true`/`1`/`false`/`0` (cualquier otro valor se ignora). En producción con TLS el proxy debe enviar `X-Forwarded-Proto: https` o definirse el override en `true`.

### Notas de honestidad para el implementador/revisor

- Esta planificación es solo documental (solo lectura de código; creado este documento y actualizada `memory.md`); no se tocaron código, tests, `README.md` ni configuración.
- La verificación es por tests unitarios/de acción con `next/headers` mockeado y cabeceras `Headers`; no hay navegador ni VM/Docker en ejecución, por lo que no se prueba una cookie real en un navegador. La limitación debe declararse en la implementación.
- No se añaden dependencias nuevas; `headers()` de `next/headers` ya se usa en `user-actions.ts` (Next 16.5.3). Los tests deben limpiar `process.env.OPENCHURCH_COOKIE_SECURE` en `afterEach`.
- `F-LEGAL — Privacidad, términos, consentimientos y publicación` sigue siendo la última funcionalidad y no bloquea esta historia.

### Implementación y resultados reales (2026-12-26, pendiente de revisión)

- **Helper (`T-256`):** `src/lib/http/cookie-secure.ts` exporta `COOKIE_SECURE_ENV = 'OPENCHURCH_COOKIE_SECURE'`, `HeaderReader` (interfaz `{ get(name): string | null }`) y `resolveCookieSecure(requestHeaders, envValue = process.env[COOKIE_SECURE_ENV])` puro, sin imports ni lectura de `NODE_ENV`: override `trim().toLowerCase()` (`true`/`1`, `false`/`0`, vacío/inválido se ignora) → `X-Forwarded-Proto` (primer valor de lista, `https`/`http`) → `Origin` (esquema `^([a-z][a-z0-9+.-]*):\/\/`) → `Referer` (igual) → `false`.
- **Conexión en acciones (`T-257`):**
  - `src/features/auth/actions/auth-actions.ts`: `import { cookies, headers } from 'next/headers'`; en `signInAction`, tras credenciales válidas, `const requestHeaders = await headers();` y `secure: resolveCookieSecure(requestHeaders)` en `cookieStore.set(SESSION_COOKIE_NAME, ...)`; resto de atributos, redirect a `/admin/panel` y `signOutAction` intactos; sin `NODE_ENV`.
  - `src/features/shell/actions/set-active-scope-action.ts`: `scopeCookieOptions(secure)` recibe el booleano; `restoreScopeCookie(store, previousValue, secure)`; en `commitActiveScope` se resuelve `const secure = resolveCookieSecure(await headers());` una vez antes de escribir/borrar y se reutiliza en la compensación; sin `NODE_ENV`; resto de lógica intacta.
- **Tests honestos:**
  - Nuevo `src/lib/http/__tests__/cookie-secure.test.ts` (25 tests): `X-Forwarded-Proto` https/HTTPS/lista/http, `Origin`/`Referer` https/http, valores no parseables, precedencia (`X-Forwarded-Proto` > `Origin` > `Referer`), default `false`, cabeceras irrelevantes, `NODE_ENV=production` con HTTP → `false` (`vi.stubEnv`), override `true`/` TRUE `/`1`/`false`/` FALSE `/`0`/vacío/`quizá` y lectura de `process.env` por llamada; prueba estática de pureza del módulo.
  - Nuevo `src/features/auth/actions/__tests__/auth-actions.test.ts` (8 tests): HTTP sin cabeceras y `x-forwarded-proto: http` → `secure: false`; https → `secure: true`; override `false` con https y `true` sin cabeceras; credenciales inválidas sin cookie ni redirect y `{ error: INVALID_CREDENTIALS }`; `signOutAction` borra cookie y redirige a `/login`; redirect a `/admin/panel` verificado; sin `NODE_ENV` en el fuente.
  - `src/features/shell/actions/__tests__/set-active-scope-action.test.ts`: mock de `next/headers` ampliado con `headers()` configurable (`state.headerEntries`); se conservan las dos aserciones existentes `secure: false` y el resto; nuevos casos https → `secure: true`, override `false` con https, override `true` sin cabeceras, restauración tras fallo de revalidación con el mismo `secure: true`, y comprobación estática sin `NODE_ENV`; `OPENCHURCH_COOKIE_SECURE` se limpia en `afterEach`.
- **Documentación (`T-258`):** `README.md` añade la nota de cookies/proxy TLS en «Puertos, proxy y accesos» y la referencia en «Nota legal y operativa» (HTTP directo con cookies sin `Secure`; Nginx `proxy_set_header X-Forwarded-Proto $scheme;`, Caddy automático, HAProxy configurable; override `OPENCHURCH_COOKIE_SECURE=true|false`).
- **Compuertas reales (`T-259`):**
  - `npx vitest run src/lib/http src/features/auth/actions src/features/shell/actions` → **3 archivos / 58 tests en verde**.
  - `npm run test` → **264 archivos / 1516 tests en verde** (`Duration 330.19s`).
  - `npm run lint` → exit 0; `npm run typecheck` → exit 0; `npm run build` → exit 0 (Next.js 16.5.3, `✓ Compiled successfully in 3.2s`, `Finished TypeScript in 11.1s`, `ƒ Proxy (Middleware)` intacto).
  - `grep -rn "secure: process.env.NODE_ENV" src --include=*.ts --include=*.tsx` → sin coincidencias; `NODE_ENV` no aparece en `auth-actions.ts`, `set-active-scope-action.ts` ni `src/lib/http/cookie-secure.ts` (solo en tests). `mailer.ts` conserva su `secure: port === 465` de SMTP, fuera de alcance.
- **Archivos tocados:** creados `src/lib/http/cookie-secure.ts`, `src/lib/http/__tests__/cookie-secure.test.ts`, `src/features/auth/actions/__tests__/auth-actions.test.ts`; modificados `src/features/auth/actions/auth-actions.ts`, `src/features/shell/actions/set-active-scope-action.ts`, `src/features/shell/actions/__tests__/set-active-scope-action.test.ts`, `README.md`, `docs/features/026-cookie-segura-segun-protocolo.md` y `memory.md`. Sin cambios en `proxy.ts`, `Dockerfile`, `docker-compose.yml`, `.env.example`, `scripts/**`, `prisma/**`, permisos, dependencias, `package.json`/lock ni tests ajenos; sin `git commit`.
- **Limitación honesta:** sin navegador ni VM/Docker en ejecución no se probó una cookie real en un navegador ni el flujo completo tras el login en la VM; la verificación es por tests unitarios y de acción con `next/headers` mockeado y cabeceras `Headers`, más lint, typecheck y build. La aprobación corresponde al revisor; `F-LEGAL` sigue siendo la última funcionalidad y no bloquea.

### Referencias

- Petición del usuario (2026-12-26): «cuando me logueo y voy a un lugar me pide otra vez loguearme y no me deja hacer nada, como que la sesión pasa pero se elimina; si llega al dashboard pero luego me sale login».
- `src/features/auth/actions/auth-actions.ts`, `src/features/shell/actions/set-active-scope-action.ts`, `src/proxy.ts`.
- `src/features/users/actions/user-actions.ts` (precedente de `headers()` y `x-forwarded-proto`).
- `Dockerfile` (`NODE_ENV=production`), `docker-compose.yml` (puerto `8000:3000`), `README.md` (proxy y HTTPS), `docs/features/024-despliegue-produccion-vm.md`.
- Tests: `src/features/shell/actions/__tests__/set-active-scope-action.test.ts`, `src/features/auth/presentation/__tests__/login-form.test.tsx`.
