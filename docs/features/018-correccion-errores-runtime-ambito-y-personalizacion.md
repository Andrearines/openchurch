# F-18 — Corrección de errores en runtime real: acciones `'use server'` inválidas y restauración de pantallas de error

- **Estado:** **Activa — `US-053` y `US-054` implementadas el 2026-12-26, pendientes de revisión.** `US-053` corrige la causa común del error al guardar personalización y del cambio de ámbito en páginas afectadas; `US-054` restaura las pantallas de error propias de `F-16`, antes ausentes del árbol.
- **Numeración comprobada:** último `US` usado `US-052`; última tarea usada `T-218` (`US-051`). `US-053` usa `T-219`…`T-222`; `US-054` usa `T-223`…`T-226`. Siguiente `D-xxx` libre: `D-110` (última usada `D-109` en `US-054`).
- **Objetivo:** que el usuario real deje de ver la pantalla de error por defecto de Next en inglés y que guardar personalización / cambiar de ámbito funcionen en el servidor compilado, sin depender de mocks de tests.
- **Sin dependencias nuevas, sin migraciones y sin cambios de schema/permisos.** `F-LEGAL` permanece como última funcionalidad y no bloquea.

## Diagnóstico en solo lectura (2026-12-26)

### Contexto de ejecución verificado

- La app está corriendo en producción (`next start` / Next **16.5.3**) sobre el build del `2026-12-26 09:41`; el código fuente actual coincide con ese build.
- Inspección de solo lectura de PostgreSQL en ejecución: `AppSettings.installed = true`, un único usuario superadmin (`role: 'SUPERADMIN'`, `isSuperadmin: true`, `sedeId: null`), una sede (`slug: 'ministerio-cantico-nuevo-sps'`, `isMain: true`). **No es un problema de datos ni de permisos** para el cambio de ámbito.

### Causa raíz común (ERROR 2 y ERROR 1 en páginas afectadas): exportaciones no-función en archivos `'use server'`

Next 16 documenta que un archivo con `'use server'` **solo puede exportar funciones `async`** (`node_modules/next/dist/docs/app/api-reference/directives/use-server.md`, `docs/messages/invalid-use-server-value.md`). Al compilar, Turbopack/Webpack inserta `ensureServerEntryExports([...])` al final del módulo de acciones (`.next/server/chunks/ssr/*_actions_mjs*.js`) y lanza en **runtime**:

> `A "use server" file can only export async functions, found object.`

El proyecto exporta constantes objeto `INITIAL_*_STATE` (y tipos asociados) desde **7 archivos `'use server'`**:

| Archivo | Export no-función | Página(s) cuyo chunk de acciones falla |
|---|---|---|
| `src/features/site/actions/site-settings-action.ts:19` | `INITIAL_SETTINGS_STATE` | `/admin/personalizar` |
| `src/features/site/actions/site-image-actions.ts:23` | `INITIAL_SITE_IMAGE_STATE` | `/admin/personalizar` |
| `src/features/sedes/actions/sede-actions.ts:22` | `INITIAL_SEDE_STATE` | `/admin/sedes` |
| `src/features/users/actions/role-actions.ts:18` | `INITIAL_ROLE_STATE` | `/admin/usuarios` |
| `src/features/users/actions/user-actions.ts:34,41,42` | `INITIAL_INVITE_STATE`, `INITIAL_ACCEPT_STATE`, `INITIAL_INVITATION_DELETE_STATE` | `/admin/usuarios`, `/invitacion/[token]` |
| `src/features/donations/actions/bank-account-actions.ts:21` | `INITIAL_ACCOUNT_DELETE_STATE` | `/admin/cuentas` |
| `src/features/donations/actions/donation-actions.ts:24` | `INITIAL_DONATION_DELETE_STATE` | `/admin/donaciones` |

**Evidencias:**

- Build real: `.next/server/chunks/ssr/1oeh_server_app_(admin)_admin_personalizar_page_actions_mjs_*.js` termina con `ensureServerEntryExports([x,y,z,A,p])` y `ensureServerEntryExports([I,F])`, donde `p = {error:null,success:null}` (imagen) y `F = {error:null,success:null}` (settings). Al evaluar el módulo de acciones de `/admin/personalizar`, la validación lanza antes de ejecutar la acción.
- `.next/server/server-reference-manifest.js` registra las constantes como si fueran Server Actions (ids `7f2529…` = `INITIAL_SETTINGS_STATE`, `7fcc8d…` = `INITIAL_SITE_IMAGE_STATE`, `7fc6a5…` = `INITIAL_SEDE_STATE`, etc.).
- Lado cliente: `.next/static/chunks/1algvx9ewvdo7.js` compila `INITIAL_SETTINGS_STATE` como `createServerReference(..., "INITIAL_SETTINGS_STATE")` (una función proxy) y la pasa a `useActionState(l, k)` en lugar del objeto literal (`src/features/site/presentation/site-settings-form.tsx:12-15`).
- **ERROR 2** (`personalizar` guardar → página de error con digest): al invocar `updateSiteSettingsAction`, se carga el chunk de acciones de `/admin/personalizar`, que falla en `ensureServerEntryExports` y la Server Action rejected termina en el error boundary de Next. Además, como defensa adicional, `src/features/site/actions/site-settings-action.ts:84` y `src/features/site/actions/site-image-actions.ts:96,112,128,144` llaman a `revalidateCmsLayouts()` **fuera** del `mutate`/try-catch: si la revalidación lanzara, también se escaparía el error de la acción.
- **ERROR 1** (`cambiar de sede` como superadmin Global → sede → mensaje «No se pudo cambiar el ámbito. Inténtalo de nuevo.»): el mensaje visible coincide con `src/features/shell/presentation/scope-picker.tsx:84-87` (catch de cualquier rechazo de la Server Action) y con `SCOPE_ERROR` de `src/features/shell/actions/set-active-scope-action.ts:22,109,117,126`. La lógica de resolución sí permite superadmin Global + todas las sedes (`src/features/shell/application/scope-resolver.ts:33-34,46-52`) y los datos reales son correctos; el fallo aparece cuando se cambia el ámbito **desde una página cuyos acciones comparten chunk con un `INITIAL_*_STATE` inválido**: el manifest asigna a `setActiveScopeAction` el mismo `moduleId` que el módulo de acciones de esa página (`personalizar` 35410, `usuarios` 29562, `sedes` 31960, `cuentas` 3214, `donaciones` 99165), por lo que cargaría el módulo roto. En páginas limpias (`/admin/panel`, blog, prédicas, eventos, proyectos) el chunk del alcance (`[root-of-the-server]__0zkkcyuilfxdo._.js`) solo valida `[m,n]`/`[t]` funciones y no falla.
- **Pendiente de confirmar con el usuario:** URL/página exacta desde la que intentó cambiar el ámbito y texto literal del mensaje. Si también falla desde `/admin/panel`, habría una segunda causa a revisar (p. ej. cookie `openchurch_scope` con `secure: true` sobre HTTP no-localhost en `set-active-scope-action.ts:29-36`, o `revalidatePath`); no hay evidencia de ello en el build ni en los datos.

**Huecos de test que explican por qué no se detectó:**

- `src/features/site/actions/__tests__/site-settings-action.test.ts:11-24` mockea `next/headers`, `next/cache`, `getCurrentUser`, `updateSiteSettings`, repositorio y storage; llama a la función directamente, sin pasar por la compilación de Next ni por `ensureServerEntryExports`.
- `src/features/shell/actions/__tests__/set-active-scope-action.test.ts:20-47` mockea `next/headers`, `next/cache`, `getCurrentUser`, `PrismaSedeRepository` y `next/navigation`; `scope-picker.test.tsx` mockea la acción completa. Ningún test recorre el flujo `superadmin Global → sede` con repositorios reales ni verifica la validez de archivos `'use server'`.
- `site-settings-form.test.tsx:8-11` mockea el módulo de acciones incluyendo `INITIAL_SETTINGS_STATE`, ocultando que en el bundle cliente llega como server reference.

### Hallazgo F-16: las pantallas de error propias se perdieron

- `src/components/ui/error-screen.tsx`, `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/(admin)/admin/error.tsx`, `src/app/(public)/web/error.tsx` y sus tests **no existen** en el árbol ni en el historial de git (`git log --all` → 0 commits para esos archivos). Tampoco existe `docs/features/016-errores-visibles.md` (0 commits). No hay tests que los importen, por lo que typecheck/build pasan; el build actual incluye el `global-error` integrado de Next (`node_modules/next/dist/compiled/next-server/app-page-turbo.runtime.prod.js` → «This page couldn’t load» / «A server error occurred. Reload to try again.» / «ERROR <digest>»), que es exactamente lo que ve el usuario.
- Verificación adicional: tampoco existen en git ni en el árbol `docs/features/012-personalizacion-avanzada.md` ni `docs/features/014-migraciones-arranque.md` (0 commits), aunque su código y su historial en `memory.md` sí están. Se documenta como hallazgo separado; no bloquea `US-053` ni `US-054`.
- El resto de lo descrito en `D-081` y en `docs/015-*` (sección «`US-046`») es la especificación normativa que se restauró en `US-054` (2026-12-26, pendiente de revisión; ver entrega abajo).

## Plan técnico breve

- **Arquitectura afectada:** acciones de servidor por feature (`src/features/*/actions/*-actions.ts`) + estados de formulario/módulos cliente + fronteras de error de App Router (`src/app/**/error.tsx`, `global-error.tsx`) + componente compartido `src/components/ui/error-screen.tsx`.
- **Patrones:** separar **contratos/estados de UI** del módulo de Server Actions (los estados iniciales pasan a módulos sin `'use server'` que importan tanto el cliente como la acción); guardia estática de límites `'use server'` con el compilador de TypeScript; fronteras de error de Next 16 con `error: unknown` + `retry()`; `ErrorScreen` cliente compartida con `role="alert"`, foco al `<h1>` y `readErrorDigest` seguro (solo `digest` validado).
- **Integración:** los formularios existentes no cambian de comportamiento; solo su import de estados. `error.tsx` bajo `(admin)` conserva el layout admin ya montado por `admin/layout.tsx`; `(public)/web/error.tsx` conserva el layout público; `global-error.tsx` es autónomo (sustituye al root layout con `<html lang="es">`, `THEME_SCRIPT` y `<style>` crítico `D-059`).
- **Sin migraciones ni dependencias nuevas.**

---

## `US-053` — Guardar personalización y cambiar de ámbito sin romper el servidor (exportaciones válidas en `'use server'`)

> **Como** superadministrador de OpenChurch, **quiero** que guardar la personalización y cambiar entre Global y una sede funcionen de verdad en el servidor compilado, **para** no ver la pantalla de error con digest ni un aviso de «no se pudo cambiar el ámbito» cuando la acción es válida.

- **Estado:** `[x]` Implementada el 2026-12-26, pendiente de revisión (`T-219`…`T-222`).
- **Usabilidad al terminar:** el superadmin puede guardar configuración del sitio (nombre, contacto, moneda, zona horaria, logo) e imágenes desde `/admin/personalizar` con mensaje de éxito en español; puede cambiar Global ↔ sede desde el selector en `/admin/panel` y en todas las páginas admin (`/admin/personalizar`, `/admin/usuarios`, `/admin/sedes`, `/admin/cuentas`, `/admin/donaciones`, etc.) y también guardar/editar en esas páginas (sedes, invitar/roles/eliminar usuarios, cuentas, donaciones, aceptar invitación), sin la pantalla por defecto de Next.
- **Alcance:** mover los estados iniciales (`INITIAL_*_STATE`) y sus tipos fuera de los archivos `'use server'`; endurecer la revalidación en las acciones de `site` para que un fallo de revalidación devuelva error en español en vez de lanzar; añadir una prueba estática que impida recurrir a exportar valores no-función en `'use server'`. No se tocan rutas, permisos, schema, `revalidate-cms.ts`, `shell/**` (salvo lo necesario si se demuestra un defecto real de ámbito) ni dependencias.

### Criterios de aceptación

1. **Acciones `'use server'` válidas**
   - **Dado** cualquier archivo de `src/` con directiva `'use server'` a nivel de archivo, **cuando** se inspeccionan sus exportaciones en tiempo de ejecución, **entonces** todas son funciones `async`; solo se permiten exportaciones borradas por TypeScript (`export type`/`export interface`).
   - **Dado** el build de producción, **cuando** se inspecciona `server-reference-manifest` y los chunks `*_actions_mjs`, **entonces** no aparecen `INITIAL_*_STATE` como server references ni como argumentos no-función de `ensureServerEntryExports`.
2. **Guardar personalización funciona en runtime**
   - **Dado** el superadmin en `/admin/personalizar`, **cuando** envía el formulario con datos válidos (con o sin logo), **entonces** `updateSiteSettingsAction` completa la escritura y devuelve `{ error: null, success: 'Los cambios ya están publicados.' }` sin lanzar; la UI muestra el mensaje de éxito.
   - **Dado** un fallo de `revalidateCmsLayouts()` tras una escritura correcta, **cuando** se ejecuta la acción de configuración o de imágenes, **entonces** la acción devuelve un estado de error en español (no lanza al error boundary) y no afirma éxito.
   - **Dado** el cliente compilado de `SiteSettingsForm` y `SiteImageSlot`, **cuando** se evalúa el estado inicial de `useActionState`, **entonces** es un objeto literal `{ error: null, success: null }` (no una función/server reference).
3. **Cambiar de ámbito funciona desde todas las páginas admin**
   - **Dado** el superadmin logueado con `openchurch_session` y Global activo, **cuando** elige la sede `ministerio-cantico-nuevo-sps` en el selector desde `/admin/personalizar`, `/admin/panel`, `/admin/usuarios`, `/admin/sedes`, `/admin/cuentas` y `/admin/donaciones`, **entonces** la acción devuelve `{ ok: true }`, escribe la cookie `openchurch_scope`, revalida `/(admin)/admin` y no muestra alerta; al volver a Global borra la cookie y tampoco muestra alerta.
   - **Dado** que el selector se invoca desde `/admin/personalizar` (o cualquier página con un `INITIAL_*_STATE` movido), **cuando** la acción responde, **entonces** no se carga ningún módulo con exportaciones no-función y no aparece «No se pudo cambiar el ámbito. Inténtalo de nuevo.» ni la pantalla de error de Next.
   - **Dado** un slug inexistente o un usuario de sede que intenta cambiar a otra sede, **cuando** se invoca la acción, **entonces** se mantiene el comportamiento aprobado (error «El ámbito solicitado no está disponible.» sin mutar cookie ni revalidar).
4. **Pruebas reales y no manipuladas**
   - **Dado** el nuevo test de límites `'use server'`, **cuando** se ejecuta, **entonces** falla si cualquier archivo `'use server'` exporta un valor no-función (incluido el caso `INITIAL_SETTINGS_STATE`) y pasa con el árbol corregido. Debe usar el parser de `typescript` (devDependency existente) o una comprobación equivalente robusta, no una lista hardcodeada de archivos.
   - **Dado** las pruebas existentes de acciones y presentación que importaban `INITIAL_*_STATE` desde los archivos de acción, **cuando** se actualizan imports/mocks, **entonces** conservan todas sus aserciones (no se eliminan ni se debilitan casos) y siguen cubriendo permisos, errores y revalidación.
   - **Dado** el flujo superadmin Global → sede → Global, **cuando** se prueba con `setActiveScopeAction` y `PrismaSedeRepository` sobre el fake Prisma en memoria (sin mockear `revalidatePath`/cookie más allá de lo necesario para el entorno Vitest), **entonces** se verifican cookie, revalidación y ausencia de error; además se deja constancia de la verificación manual real en la app en ejecución.
5. **Calidad**
   - **Dado** el proyecto, **cuando** se ejecutan `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`, **entonces** todo queda en verde; en el build se comprueba que los chunks de acciones dejan de fallar al cargar y que el manifest ya no registra constantes.
   - **Dado** el código de producción, **entonces** no se tocan permisos, Prisma/schema, dependencias, `proxy.ts`, `revalidate-cms.ts` (salvo que la verificación demuestre un defecto real) ni tests ajenos.

### Tareas

- `[x]` **`T-219`** — Crear módulos de estados **sin `'use server'`** y mover allí tipos + constantes iniciales:
  - `src/features/site/actions/site-action-states.ts`: `SiteSettingsActionState`, `INITIAL_SETTINGS_STATE`, `SiteImageActionState`, `INITIAL_SITE_IMAGE_STATE`.
  - `src/features/sedes/actions/sede-action-state.ts`: `SedeActionState`, `INITIAL_SEDE_STATE`.
  - `src/features/users/actions/user-action-states.ts`: `RoleActionState`, `INITIAL_ROLE_STATE`, `InviteActionState`, `INITIAL_INVITE_STATE`, `AcceptActionState`, `INITIAL_ACCEPT_STATE`, `InvitationDeleteActionState`, `INITIAL_INVITATION_DELETE_STATE`.
  - `src/features/donations/actions/donation-action-states.ts`: `AccountActionState`, `INITIAL_ACCOUNT_DELETE_STATE`, `DonationActionState`, `DonationDeleteActionState`, `INITIAL_DONATION_DELETE_STATE` y `PublicDonationActionState`.
  - Actualizados los 7 archivos `'use server'` (y `public-donation-actions.ts` para el tipo público) para importar los estados y exportar solo funciones `async`.
  - Actualizados los componentes cliente que importaban los estados desde los archivos de acción: `site-settings-form.tsx`, `site-image-slot.tsx`, `sede-form.tsx`, `sedes-manager.tsx`, `users-panel.tsx`, `roles-panel.tsx`, `accept-invitation-form.tsx`, `accounts-panel.tsx`, `donations-panel.tsx`, `bank-account-form.tsx` y `donation-form.tsx`.
  - Endurecidos `site-settings-action.ts` y `site-image-actions.ts`: `revalidateCmsLayouts()` se ejecuta en un helper que captura fallos (salvo `NEXT_REDIRECT`) y devuelve error en español sin éxito.
- `[x]` **`T-220`** — Actualizados imports y mocks en los tests afectados, sin debilitar aserciones: `site-settings-action.test.ts`, `site-image-actions.test.ts`, `site-settings-form.test.tsx`, `site-image-slot.test.tsx`, `site-images-manager.test.tsx`, `sede-actions.test.ts`, `delete-sede-action.test.ts`, `sedes-manager.test.tsx`, `sedes-refresh-navigation.test.tsx`, `user-actions.test.ts`, `delete-invitation-action.test.ts`, `users-panel.test.tsx`, `roles-panel.test.tsx`, `accept-invitation-form.test.tsx`, `delete-account-action.test.ts`, `delete-donation-action.test.ts`, `accounts-components.test.tsx` y `donation-components.test.tsx`.
- `[x]` **`T-221`** — Creado `src/test/use-server-exports.test.ts` con el parser de `typescript` (recorre `src/`, detecta directiva a nivel de archivo y valida exportaciones; control positivo con `INITIAL_SETTINGS_STATE`, casos de función no async/clase/enum/reexportación y directiva interna ignorada). Ampliado `set-active-scope-action.test.ts` para usar `PrismaSedeRepository` real sobre fake Prisma con recorrido conectado Global → sede → Global y fallo de revalidación controlado; añadidas pruebas de fallo de revalidación en `site-settings-action.test.ts` y en las cuatro acciones de `site-image-actions.test.ts`.
- `[x]` **`T-222`** — Compuertas ejecutadas: enfocado 4 archivos / 46 tests, suites afectadas 81 archivos / 498 tests, suite completa final 246 archivos / 1259 tests, `lint`, `typecheck` y `build` en verde; inspección de `.next` sin `INITIAL_*` en manifest/cliente y `ensureServerEntryExports` solo con funciones. Entrega detallada abajo; la prueba manual en la app en ejecución queda pendiente por no tener credenciales/navegador en este entorno.

### Entrega de `US-053` (2026-12-26)

- **Estados fuera de `'use server'`:** los tipos y constantes iniciales viven en `site-action-states.ts`, `sede-action-state.ts`, `user-action-states.ts` y `donation-action-states.ts`; los módulos de acciones solo exportan funciones `async`. Los estados iniciales de los formularios quedan como objetos literales en el bundle cliente, no como server references.
- **Revalidación endurecida:** `updateSiteSettingsAction` y las cuatro acciones de imágenes capturan fallos de `revalidateCmsLayouts()` (relanzando solo `NEXT_REDIRECT`) y devuelven `{ error, success: null }` en español (`«Los cambios se guardaron, pero no se pudo actualizar el sitio. Recarga la página para verlos.»` / `«La acción se completó, pero no se pudo actualizar el sitio. Recarga la página para ver los cambios.»`), sin lanzar al error boundary ni afirmar éxito.
- **Guardia estática:** `src/test/use-server-exports.test.ts` recorre todos los `.ts`/`.tsx` de `src/` con directiva `'use server'` de archivo, parses con TypeScript y falla ante cualquier exportación de valor que no sea función `async` (variables objeto, funciones síncronas, clases, enums, `export default` no async y reexportaciones de valor); permite `export type`/`export interface`.
- **Ámbito conectado:** `set-active-scope-action.test.ts` ya no mockea `PrismaSedeRepository`: usa el repositorio real sobre el fake Prisma en memoria. Añade el recorrido superadmin Global → sede → Global (cookie, revalidación admin y `{ ok: true }`) y el fallo de revalidación controlado con error en español y cookie restaurada; las pruebas previas se conservan.
- **Verificación real ejecutada:**
  - `npx vitest run src/test/use-server-exports.test.ts src/features/shell/actions/__tests__/set-active-scope-action.test.ts src/features/site/actions/__tests__/site-settings-action.test.ts src/features/site/actions/__tests__/site-image-actions.test.ts` → 4 archivos / 46 tests en verde.
  - `npx vitest run src/features/site src/features/sedes src/features/users src/features/donations src/features/shell/actions` → 81 archivos / 498 tests en verde.
  - `npm run test` → primera ejecución: 245/246 archivos y 1258/1259 tests con 1 fallo ajeno intermitente en `src/features/projects/presentation/__tests__/projects-components.test.tsx` (foco en `role="alert"`); aislado pasó 12/12; ejecución completa posterior en limpio → **246 archivos / 1259 tests en verde**.
  - `npm run lint` → exit 0; `npm run typecheck` → exit 0; `npm run build` → exit 0 (Next 16.5.3; rutas `ƒ`, `ƒ Proxy (Middleware)` intactas).
  - Inspección de `.next`: `server-reference-manifest` sin entradas `INITIAL_*`; ningún archivo `.js` de `.next/server` conserva esas constantes (solo `.map` de fuentes); todas las llamadas `ensureServerEntryExports([...])` contienen únicamente identificadores de función (sin objetos); el chunk cliente de personalizar contiene el estado literal `{error:null,success:null}` y solo referencias `createServerReference` de acciones con nombre; `.next/static` sin `createServerReference` hacia `INITIAL_*`.
- **Limitación:** no se ejecutó la prueba manual en la app en ejecución (guardar en `/admin/personalizar` y cambiar Global ↔ sede) por no disponer de navegador ni credenciales del superadmin en este entorno; el build y los tests cubren el contrato. Historia **no aprobada**: corresponde al revisor.

### Archivos permitidos/esperados

- **Nuevos:**
  - `src/features/site/actions/site-action-states.ts`
  - `src/features/sedes/actions/sede-action-state.ts`
  - `src/features/users/actions/user-action-states.ts`
  - `src/features/donations/actions/donation-action-states.ts`
  - `src/test/use-server-exports.test.ts`
- **Modificados (solo imports/estados/acciones y sus tests):**
  - `src/features/site/actions/{site-settings-action.ts,site-image-actions.ts}` y sus tests en `src/features/site/actions/__tests__/`
  - `src/features/site/presentation/{site-settings-form.tsx,site-image-slot.tsx}` y sus tests
  - `src/features/sedes/actions/sede-actions.ts` y sus tests en `src/features/sedes/actions/__tests__/`
  - `src/features/sedes/presentation/{sede-form.tsx,sedes-manager.tsx}` y tests de presentación/refresh que importen `INITIAL_SEDE_STATE`
  - `src/features/users/actions/{role-actions.ts,user-actions.ts}` y sus tests
  - `src/features/users/presentation/{users-panel.tsx,roles-panel.tsx,accept-invitation-form.tsx}` y sus tests
  - `src/features/donations/actions/{bank-account-actions.ts,donation-actions.ts}` y sus tests
  - `src/features/donations/presentation/{accounts-panel.tsx,donations-panel.tsx}` y sus tests de presentación
  - `src/features/shell/actions/__tests__/set-active-scope-action.test.ts` (solo si se amplía la prueba conectada de ámbito)
  - `docs/features/018-correccion-errores-runtime-ambito-y-personalizacion.md` y `memory.md`
- **Prohibido:** tocar Prisma/schema, permisos, dependencias, `proxy.ts`, componentes de otras features, `revalidate-cms.ts` (salvo defecto real demostrado), `shell/**` de producción (salvo defecto real demostrado), o tests ajenos sin motivo declarado.

---

## `US-054` — Restaurar pantallas de error propias y recuperables de `F-16` (`ErrorScreen`, `error.tsx` y `global-error.tsx`)

> **Como** usuario del admin o del sitio público, **quiero** ver una pantalla de error en español, segura y recuperable cuando algo falla inesperadamente, **para** no quedarme con la pantalla genérica de Next en inglés («This page couldn’t load / A server error occurred. Reload to try again. / ERROR <digest>») ni perder el contexto de lo que estaba haciendo.

- **Estado:** `[x]` Implementada el 2026-12-26, pendiente de revisión (`T-223`…`T-226`).
- **Usabilidad al terminar:** ante un error inesperado (incluido un digest de servidor) el usuario ve una pantalla OpenChurch en español con `role="alert"`, título enfocado, botón «Reintentar» (`retry()`), enlace de salida adecuado según la zona (`/web`, `/admin/panel`), y el `digest` saneado solo si cumple `/^[A-Za-z0-9_-]{1,64}$/`; nunca ve stack, SQL, `FormData`, tokens ni credenciales. En admin conserva el layout admin ya montado; en el sitio público conserva su layout; el error global (fallo del root layout) muestra una pantalla autónoma con tema oscuro `D-059`.
- **Alcance:** restaurar los archivos desaparecidos de `F-16`/`US-046` conforme a `D-081` y a la sección «`US-046`» de `docs/features/015-*`, recrear `docs/features/016-errores-visibles.md` y volver a cubrirlos con tests reales. No se toca `shell/**`, `site/**`, `not-found.tsx`, toaster, `globals.css`, `Button`/`Card`, `theme-script`, Prisma, configuración ni dependencias.

### Criterios de aceptación

1. **`ErrorScreen` compartida (`src/components/ui/error-screen.tsx`)**
   - **Dado** un error con `digest` válido (`/^[A-Za-z0-9_-]{1,64}$/`), **cuando** se renderiza `ErrorScreen`, **entonces** muestra copy en español, `role="alert"`, `aria-labelledby` apuntando al `<h1>` (enfocado al montar), icono Lucide decorativo, acciones «Reintentar» y salida con target ≥44 px, responsive desde 320 px y `motion-reduce:transition-none`.
   - **Dado** un error con `message`, stack, SQL, `FormData`, tokens o credenciales, **cuando** se renderiza, **entonces** nunca se muestran esos datos; un `digest` inválido/ausente no se pinta y valores no-`Error` o getters que lanzan no rompen el componente.
   - **Dado** que se pulsa «Reintentar», **cuando** hay callback, **entonces** invoca `retry()` (no `reset`).
2. **Fronteras por zona**
   - **Dado** un fallo de render en la raíz, **cuando** actúa `src/app/error.tsx`, **entonces** muestra `ErrorScreen` con `<main>` propio y salida a `/web`, sin toaster.
   - **Dado** un fallo en `/admin/*`, **cuando** actúa `src/app/(admin)/admin/error.tsx`, **entonces** conserva el layout admin (no duplica ni rompe el `AppShell` del layout), ofrece salida a `/admin/panel` y una nota prudente sobre guardar («Si estabas guardando, comprueba el registro antes de volver a enviarlo.») sin afirmar si se guardó o deshizo; usa `retry()` y no captura `notFound()`/`redirect()`.
   - **Dado** un fallo en `/web/*`, **cuando** actúa `src/app/(public)/web/error.tsx`, **entonces** conserva el layout público y ofrece salida a `/web`.
   - **Dado** un fallo que sustituye al root layout, **cuando** actúa `src/app/global-error.tsx`, **entonces** renderiza `<html lang="es" data-theme="dark" suppressHydrationWarning>` y `<body>` propios, `<head>` con `<title>`, `<style>` crítico `D-059` (oscuro y claro), foco, 44 px, reduced motion, `THEME_SCRIPT` reutilizado e importa `./globals.css` sin modificarlo; sin `MotionProvider`, `ToastProvider`, `next/font`, `next/link`, layout ni Prisma; el enlace de salida usa `<a>` nativo.
3. **Pantalla real en producción**
   - **Dado** el build de producción con las fronteras restauradas, **cuando** el usuario provoca un error de servidor (por ejemplo, invocando temporalmente un digest o navegando a una ruta que lance en un entorno de prueba controlado), **entonces** se renderiza la pantalla OpenChurch en español en lugar de la pantalla integrada de Next en inglés.
4. **Tests y documentación**
   - **Dado** el código restaurado, **cuando** se ejecutan los tests nuevos, **entonces** existe `error-screen.test.tsx` cubriendo digest válido/inválido, ausencia de credenciales/stack/SQL/FormData, foco al `<h1>`, tolerancia a no-`Error` y getters que lanzan; y cinco `error.test.tsx` (root, admin, pública, global y frontera correspondiente) cubriendo `retry()`, salida, sin toast y sin capturar `notFound()`/`redirect()`.
   - **Dado** que falta `docs/features/016-errores-visibles.md`, **cuando** se restaura, **entonces** documenta la política de error, las fronteras, los archivos y la entrega, coherente con `D-081` y sin inventar aprobaciones.
   - **Dado** el proyecto, **cuando** se ejecutan `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`, **entonces** todo queda en verde y el build reconoce las convenciones (`_global-error` y los `error.tsx` en referencias de servidor).

### Tareas

- `[x]` **`T-223`** — Crear `src/components/ui/error-screen.tsx` (cliente) con `readErrorDigest` seguro, foco programático al `<h1>`, `role="alert"`, `aria-labelledby`, icono Lucide decorativo `CircleAlert`, `Card`/`Button` reutilizados, acciones «Reintentar» (`retry()`) y salida con `<a>` nativo; soportar las variantes de copy/nota para admin y público sin acoplar al router.
- `[x]` **`T-224`** — Crear las cuatro fronteras: `src/app/error.tsx` (root, `<main>` propio, salida `/web`), `src/app/(admin)/admin/error.tsx` (conserva layout admin, salida `/admin/panel`, nota de guardado prudente), `src/app/(public)/web/error.tsx` (conserva layout público, salida `/web`) y `src/app/global-error.tsx` autónomo (`<html lang="es">`, `<head>`, `<style>` crítico `D-059`, `THEME_SCRIPT`, `./globals.css`, sin providers/fuentes/`next/link`/Prisma).
- `[x]` **`T-225`** — Tests reales: `src/components/ui/__tests__/error-screen.test.tsx` y `error.test.tsx` por frontera (`src/app/error.test.tsx`, `src/app/global-error.test.tsx`, `src/app/(admin)/admin/error.test.tsx`, `src/app/(public)/web/error.test.tsx`) cubriendo digest, seguridad, foco, `retry()`, salida y que no se capturan `notFound()`/`redirect()`.
- `[x]` **`T-226`** — Recrear `docs/features/016-errores-visibles.md` con la especificación y entrega (sin declarar aprobación); ejecutar compuertas (`npm run test`, `npm run lint`, `npm run typecheck`, `npm run build`), verificar en el build los chunks de `global-error`/`error.tsx`, actualizar `docs/features/018-*` y `memory.md`. Opcionalmente, si el coordinador lo pide, reconstruir también los docs perdidos `docs/features/012-personalizacion-avanzada.md` y `docs/features/014-migraciones-arranque.md` (no bloquea esta historia).

### Entrega de `US-054` (2026-12-26)

- **Restauración de `F-16`:** se recrearon `src/components/ui/error-screen.tsx`, las cuatro fronteras (`src/app/error.tsx`, `src/app/(admin)/admin/error.tsx`, `src/app/(public)/web/error.tsx`, `src/app/global-error.tsx`), sus cinco archivos de test y `docs/features/016-errores-visibles.md` según `D-081` y la sección «`US-046`» de `docs/015-*`.
- **`ErrorScreen`:** componente cliente con `role="alert"`, `aria-labelledby` al `<h1>` enfocado al montar, `aria-describedby`, icono Lucide `CircleAlert` decorativo, `Card`/`Button` reutilizados, «Reintentar» (`onRetry` sin argumentos), salida con `<a>` nativo, `min-h-11`/responsive desde 320 px y `motion-reduce:transition-none`. `readErrorDigest(error)` solo acepta `digest` cadena con `/^[A-Za-z0-9_-]{1,64}$/` mediante acceso protegido con `try/catch`; tolera no-`Error`, `getters` que lanzan y `Proxy`; nunca muestra `message`, stack, SQL, `FormData`, tokens ni credenciales. No usa router ni proveedores.
- **Fronteras:** raíz con `<main>` propio y salida `/web`; admin conserva `AppShell` del layout, sale a `/admin/panel` y muestra la nota «Si estabas guardando, comprueba el registro antes de volver a enviarlo.»; pública conserva el layout público y sale a `/web`; global autónoma con `<html lang="es" data-theme="dark" suppressHydrationWarning>`, `<head>` con `<title>Error · OpenChurch</title>`, `THEME_SCRIPT` reutilizado, `<style>` crítico `D-059` (oscuro y claro, foco, 44 px y reduced motion), `<body>` propio, `./globals.css` importado sin modificar y salida `<a>` nativo; sin `MotionProvider`/`ToastProvider`/`next/font`/`next/link`/Prisma. Todas usan `retry()` (no `reset`), sin toaster ni captura de `notFound()`/`redirect()`.
- **Tests:** `error-screen.test.tsx` (digest válido/inválido/ausente, seguridad, no-`Error`, `getter`/`Proxy` que lanzan, foco, `role="alert"`, icono, targets/clases, retry) y los cuatro tests de frontera (copy/salida por zona, digest saneado, secretos fuera, `retry()`, `<a>` nativo, sin toaster, sin `notFound()`/`redirect()`, guardia de fuente contra `reset`/`next/navigation`, y documento autónomo de `global-error` con `renderToStaticMarkup`).
- **Verificación real ejecutada:**
  - Enfocado `npx vitest run src/components/ui/__tests__/error-screen.test.tsx src/app/error.test.tsx src/app/global-error.test.tsx "src/app/(admin)/admin/error.test.tsx" "src/app/(public)/web/error.test.tsx"` → **5 archivos / 39 tests en verde**.
  - `npm run test` → **251 archivos / 1298 tests en verde**.
  - `npm run lint` → exit 0; `npm run typecheck` → exit 0; `npm run build` → exit 0 (Next 16.5.3, `✓ Compiled successfully`, rutas `ƒ` y `ƒ Proxy (Middleware)` intactas).
  - `.next`: manifiestos cliente referencian `src/app/error.tsx` (46 páginas), `(admin)/admin/error.tsx` (21) y `(public)/web/error.tsx` (20); chunks de servidor `src_app_error_tsx_*`, `src_app_(admin)_admin_error_tsx_*`, `src_app_(public)_web_error_tsx_*`; ruta `_global-error` emitida (`.next/server/app/_global-error.*`); chunks `src_app_global-error_tsx_*` y estáticos con copy, `openchurch-theme`, tokens `#1F2429`/`#EEF2F6`, `min-height: 44px` y `prefers-reduced-motion: reduce`; utilidades de `ErrorScreen` en el CSS de Tailwind.
- **Limitación:** sin navegador ni daemon Docker no se provocó un fallo real en producción ni se revisó visualmente 320/768/1440 px o ambos temas; se verifica por contrato y build. Historia **no aprobada**: corresponde al revisor. `F-LEGAL` permanece al final sin bloquear.

### Archivos permitidos/esperados

- **Nuevos/restaurados:**
  - `src/components/ui/error-screen.tsx`
  - `src/components/ui/__tests__/error-screen.test.tsx`
  - `src/app/error.tsx`
  - `src/app/error.test.tsx`
  - `src/app/global-error.tsx`
  - `src/app/global-error.test.tsx`
  - `src/app/(admin)/admin/error.tsx`
  - `src/app/(admin)/admin/error.test.tsx`
  - `src/app/(public)/web/error.tsx`
  - `src/app/(public)/web/error.test.tsx`
  - `docs/features/016-errores-visibles.md`
- **Modificados:** `docs/features/018-correccion-errores-runtime-ambito-y-personalizacion.md`, `memory.md`.
- **Prohibido:** `shell/**`, `site/**`, `F-15`, `not-found.tsx`, toaster, `globals.css`, `Button`/`Card`, `theme-script`, Prisma, configuración, dependencias, y cualquier otro test existente.

---

## Notas de verificación para el coordinador

- **Orden recomendado:** `US-053` primero (desbloquea guardar/cambiar ámbito y permite volver a probar el flujo real); `US-054` después (así cualquier fallo que quede se ve con la pantalla en español en lugar de la de Next).
- **Información útil del usuario para confirmar el diagnóstico de ERROR 1:** URL exacta donde intentó cambiar el ámbito (¿`/admin/panel`, `/admin/personalizar`, `/admin/usuarios`, `/admin/sedes`?), texto literal del aviso (¿«No se pudo cambiar el ámbito…» o «El ámbito solicitado no está disponible.»?) y si accede a la app por `http://localhost:8000` o por otra IP/HTTP. Con el build y los datos verificados, la causa común de las páginas afectadas es la de `US-053`; si también falla desde `/admin/panel`, revisar primero la cookie `secure` sobre HTTP y los logs del servidor antes de ampliar alcance.
- **No se modificó código ni tests en esta planificación.** Solo se creó este documento y se actualizó `memory.md`; sin `git commit`.
