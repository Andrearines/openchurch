# F-17 — Cierre de verificación: flujo instalación → acceso → panel y archivos varios

- **Estado:** `US-051` **implementada el 2026-12-26, pendiente de revisión** (solo tests y documentación, sin cambios de producción); `US-052` **evaluada el 2026-12-26 y cerrada sin alcance** (no requiere implementador).
- **Numeración comprobada:** último `US` previo `US-050` (`docs/features/013-rediseno-calendario.md`); última tarea previa `T-215`; próxima decisión libre `D-103`/`D-104`. `US-051` usa `T-216`…`T-218`; `US-052` no asigna tareas.
- **Alcance:** cerrar el único eslabón no probado de extremo a extremo del primer arranque (`setup` → `login` con el superadmin creado → `panel`) y documentar la evaluación de archivos supuestamente huérfanos.
- **Sin dependencias nuevas, sin migraciones y sin cambios de schema/permisos.** `F-LEGAL` permanece como última funcionalidad y no bloquea.

## Diagnóstico de código (solo lectura, 2026-12-26)

- `src/features/setup/__tests__/setup-to-panel-flow.test.tsx` **ya existe** y está en verde (4/4 tests ejecutados con `npx vitest run`). Cubre:
  - contrato de transporte (`next.config.ts` con `bodySizeLimit: '3mb'`) y regla de dominio (`MAX_LOGO_BYTES = 2 MB`, `validateLogo`);
  - `setupAction` real sobre `PrismaInstallRepository` (con `@/lib/db/prisma-client` falso en memoria): instala, guarda logo en RustFS (`logos/...`), redirige a `/admin/panel`, deja `isInstalled() === true`;
  - `proxy` sin sesión: `/admin/panel` → `/login`, `/setup` → `/admin/panel`;
  - render de `AdminPanelPage`, `AdminSedePage` (con `notFound()` para slug inexistente), `WebHomePage` y `WebSedePage` con los datos de la instalación;
  - rechazo de logo >2 MB y SVG sin instalar nada ni subir objeto.
- **Hueco real:** el archivo no conecta el superadmin creado por `/setup` con el inicio de sesión. El tramo se cubre por piezas (`complete-setup.test.ts` verifica que el hash `scrypt:` se guarda; `sign-in.test.ts` usa un fixture distinto), pero ninguna prueba verifica que la contraseña guardada por `setupAction` sirva en `signIn`/`getCurrentUser` y que el `proxy` deje pasar `/admin/panel` con la cookie de sesión resultante. `setup-to-panel-flow.test.tsx` renderiza el panel con `resolveScopeFromRequest` mockeado y sin sesión real.
- **Resto de cobertura relacionado:** `src/features/setup`, `src/proxy.test.ts`, `src/proxy.auth.test.ts`, `src/lib/config/install-state.test.ts` y `src/features/auth` quedaron en **23 archivos / 101 tests en verde** en la inspección.
- `src/features/events/presentation/calendar-view.tsx` **no es huérfano**: está declarado y probado en `docs/features/013-rediseno-calendario.md` (`US-050`, `T-212`…`T-215`) y fue modificado por `US-042` dentro de `docs/features/015-*`.
- `src/test/infrastructure/` **no existe** en el árbol real; `src/test/` contiene únicamente `setup.ts`, `redesign/qa-matrix.test.tsx` y `redesign/qa-bundle-audit.test.tsx` (estos dos últimos declarados por `US-028` en `docs/features/010-rediseno-ui.md`). No hay archivos huérfanos pendientes de asignar. La ausencia de `container-startup.test.ts` mencionada en la bitácora histórica de `US-035` corresponde a `F-14`, no a un archivo sin historia.

---

## `US-051` — Flujo de instalación y acceso al panel con el superadmin creado

**Como** administrador que instala OpenChurch por primera vez, **quiero** completar `/setup` y entrar con el correo y la contraseña del superadmin que acabo de crear **para** llegar a `/admin/panel` con la iglesia, la sede y el sitio público ya operativos, sin regresiones en el guard de instalación ni en el de autenticación.

- **Usabilidad al terminar:** el recorrido real `/setup` → `/admin/panel` → `/login` → `/admin/panel` queda protegido por una prueba conectada; cualquier regresión futura en la cadena `setupAction` → hash guardado → `signIn` → sesión opaca → `proxy` → panel se detecta antes de desplegar. No añade una pantalla nueva: la capacidad ya existe y se cierra su verificación de extremo a extremo.
- **Alcance:** **solo tests** (más documentación). No se prevén cambios en código de aplicación. Si la prueba conectada revelara un defecto real de producción, el implementador debe detenerse y reportarlo al coordinador sin ampliar alcance por su cuenta.

### Criterios de aceptación

1. **Instalación encadenada**
   - **Dado** un formulario válido de `/setup` con logo PNG ≤ 2 MB, **cuando** se ejecuta `setupAction`, **entonces** `installed` queda en `true`, se crean iglesia/sede/superadmin en la misma transacción, el logo se guarda en RustFS bajo `logos/` y la acción redirige a `/admin/panel`.
   - **Dado** el estado instalado y sin cookie de sesión, **cuando** el `proxy` recibe `/admin/panel`, **entonces** redirige a `/login`; `/setup` redirige a `/admin/panel`; `/` redirige a `/web`.
2. **Acceso con el superadmin creado por `/setup`**
   - **Dado** el correo y la contraseña usados en `/setup`, **cuando** se ejecuta el inicio de sesión real (`signIn` con `PrismaUserRepository` y `PrismaSessionRepository` sobre el Prisma falso en memoria), **entonces** devuelve `status: 'ok'`, crea una fila `Session` cuyo `token` es el SHA-256 del token entregado (nunca el token en claro), y `getCurrentUser(token)` real devuelve el superadmin con `role: 'SUPERADMIN'`, `isSuperadmin: true`, `sedeId: null`.
   - **Dado** el token de sesión recién creado en la cookie `openchurch_session`, **cuando** el `proxy` recibe `/admin/panel`, **entonces** deja pasar (sin redirección a `/login`); si visita `/login` con esa sesión, redirige a `/admin/panel`.
   - **Dado** una contraseña incorrecta para el mismo correo del superadmin, **cuando** se intenta iniciar sesión, **entonces** devuelve `invalid` con el mensaje genérico `Correo o contraseña incorrectos` y no crea ninguna sesión.
3. **Panel y rutas posteriores sin regresión**
   - **Dado** el superadmin y los datos creados por `/setup`, **cuando** se renderizan `/admin/panel`, `/admin/sedes/templo-principal`, `/web` y `/web/templo-principal`, **entonces** muestran el nombre de la iglesia, el logo servido por `/api/assets/logos/...`, el nombre/correo del superadmin, los enlaces de sede y los datos públicos; un slug inexistente mantiene `notFound()`.
4. **Rechazos que no instalan**
   - **Dado** un logo mayor a 2 MB o un SVG, **cuando** se envía el formulario, **entonces** `setupAction` devuelve error en línea, no llama al almacenamiento y `installed` sigue en `false`.
   - **Dado** una segunda ejecución de `/setup` con el sistema ya instalado, **cuando** se ejecuta `setupAction`, **entonces** redirige a `/admin/panel` sin duplicar iglesia, sede ni superadmin.
5. **Calidad**
   - **Dado** el proyecto, **cuando** se ejecutan `npx vitest run src/features/setup/__tests__/setup-to-panel-flow.test.tsx`, `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`, **entonces** todo queda en verde, sin omitir ni debilitar aserciones existentes.
   - **Dado** la suite existente, **entonces** las 4 pruebas actuales del archivo se conservan con sus aserciones íntegras y solo se amplían con los casos nuevos.

### Tareas

- [x] **`T-216`** — Ampliar el doble de Prisma en `src/features/setup/__tests__/setup-to-panel-flow.test.tsx`: añadir `user.findUnique({ where: { email } })` (respetando `select`/devolución del usuario creado en memoria) y el modelo `session` (`create`, `findUnique` por `token` hash, `deleteMany`), reiniciando su estado en `beforeEach`. Mantener intactos los modelos y aserciones actuales (`appSettings`, `churchSettings`, `sede`, `user`, `siteImage`, `$transaction`, `storagePut`).
- [x] **`T-217`** — Añadir pruebas conectadas de acceso tras la instalación usando los casos de uso y repositorios reales sobre el Prisma falso: `setupAction` → `signIn` con el correo/contraseña del formulario (éxito, hash de sesión en `Session`, `getCurrentUser` real) → `proxy` con cookie `openchurch_session` deja pasar `/admin/panel` y redirige `/login` a `/admin/panel`; contraseña incorrecta no crea sesión ni cookie; conservar y verificar el resto del flujo (panel, sede, sitio público y rechazos de logo). No mockear el hash ni `verifyPassword`.
- [x] **`T-218`** — Verificación y documentación: ejecutar el test enfocado, `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`; actualizar este documento y `memory.md` con el resultado real, sin declarar aprobación. Sin cambios de código de producción salvo autorización expresa del coordinador ante un defecto real demostrado.

### Entrega `US-051` — 2026-12-26 · implementada, pendiente de revisión

- **Alcance real:** solo tests y documentación; no se tocó código de producción ni se detectó ningún defecto real. El único archivo de tests modificado es `src/features/setup/__tests__/setup-to-panel-flow.test.tsx`; las 4 pruebas originales se conservan íntegras y se añadieron 3 casos conectados (7 en total).
- **`T-216`:** el doble en memoria añade `state.sessions` (reiniciado en `beforeEach`), `user.findUnique` por `email`/`id` que respeta `select` devolviendo solo los campos pedidos, y `session.{create,findUnique,deleteMany}` con borrado por `token` o por `expiresAt.lt` y conteo real. Los modelos y mocks existentes (`appSettings`, `churchSettings`, `sede`, `user`, `siteImage`, `$transaction`, `storagePut`) siguen intactos.
- **`T-217`:** con `setupAction` real y luego `signIn` + `PrismaUserRepository` + `PrismaSessionRepository` reales sobre el Prisma falso: el hash `scrypt:` guardado por `/setup` autentica; la `Session` guarda el SHA-256 del token (nunca el token en claro); `getCurrentUser` real devuelve el superadmin (`role: 'SUPERADMIN'`, `isSuperadmin: true`, `sedeId: null`); el `proxy` con cookie `openchurch_session` deja pasar `/admin/panel` (200 sin `location`) y redirige `/login` a `/admin/panel`; con contraseña incorrecta `signIn` devuelve `{ status: 'invalid' }` (mensaje genérico `Correo o contraseña incorrectos`), no hay filas en `Session` y `/admin/panel` sin cookie sigue redirigiendo a `/login`; una segunda ejecución de `/setup` con el sistema instalado redirige a `/admin/panel` sin duplicar iglesia, sede ni superadmin y sin volver a subir el logo. Sin mocks del hash ni de `verifyPassword`.
- **`T-218`:** `npx vitest run src/features/setup/__tests__/setup-to-panel-flow.test.tsx` → **1 archivo / 7 tests en verde**; `npm run test` → **245 archivos / 1247 tests en verde** (`Duration 361.70s`, ninguno omitido); `npm run lint` → exit 0; `npm run typecheck` → exit 0; `npm run build` → exit 0 (`✓ Compiled successfully in 1053ms`, `Finished TypeScript in 7.6s`, rutas `ƒ` y `ƒ Proxy (Middleware)` intactas). Sin `git commit`. Historia **no aprobada**: la aprueba el revisor.

### Archivos permitidos/esperados

- **Nuevo (ya creado por esta planificación):** `docs/features/017-cierre-setup-panel-y-archivos.md`.
- **Modificados por `US-051`:**
  - `src/features/setup/__tests__/setup-to-panel-flow.test.tsx` (único archivo de código/tests a tocar)
  - `docs/features/017-cierre-setup-panel-y-archivos.md` (estado/bitácora)
  - `memory.md` (estado, decisión y bitácora)
- **No se tocan:** `src/features/setup/**` (resto de archivos), `src/features/auth/**`, `src/features/shell/**`, `src/app/**`, `src/proxy.ts`, `src/lib/config/install-state.ts`, `next.config.ts`, `prisma/**`, `package.json`/`package-lock.json`, ni tests de otras historias. Sin dependencias nuevas.

---

## `US-052` — Archivos varios no declarados: **evaluada, cerrada sin alcance**

**Estado:** evaluada el 2026-12-26 durante la inspección del árbol real. **No requiere implementador, no asigna tareas (`T-xxx`) y no modifica código ni tests.** No debe entregarse como slice al implementador.

### Evidencia de la evaluación

- **`src/features/events/presentation/calendar-view.tsx`** (y `calendar-range.ts`) ya está cubierto por `US-050`/`T-212`…`T-215` en `docs/features/013-rediseno-calendario.md`, con sus pruebas `calendar-range.test.ts` y `calendar-view.test.tsx`; además `US-042` lo modificó dentro de los archivos declarados en `docs/features/015-*`. No es un archivo huérfano.
- **`src/test/infrastructure/`** no existe en el árbol real. `src/test/` contiene solo `setup.ts` y `redesign/{qa-matrix,qa-bundle-audit}.test.tsx` (declarados por `US-028` en `docs/features/010-rediseno-ui.md`). No hay nada pendiente que asignar aquí.
- Barrido de `src/` y de `git status`: los archivos no mencionados literalmente en la documentación pertenecen a features cuyos globs de alcance los cubren (`src/features/setup/**` en `F-01`, `src/features/auth/**` en `F-02`, `src/features/site/**` en `F-04`/`F-10`, etc.), y todos los archivos modificados/no rastreados del árbol corresponden a historias ya declaradas de `F-15` (`US-041`…`US-045`), sin archivos huérfanos fuera de historia.
- **Nota histórica:** la bitácora de `US-035` (`F-14`) menciona `src/test/infrastructure/container-startup.test.ts`, ausente del árbol y de Git. Si se desea recuperar esa prueba, corresponde a `F-14`/`US-035` (verificación de arranque del contenedor), nunca a `US-052` ni a un archivo sin historia.

### Criterios de cierre

- **Dado** el árbol actual, **entonces** no existe ningún archivo de producción, test o infraestructura sin historia/archivo permitido que requiera un slice nuevo.
- **Dado** el estado de `memory.md`, **entonces** `US-052` aparece como **Evaluada — cerrada sin alcance**, sin tareas pendientes y sin implementador.
- **Dado** el cierre, **entonces** no se modifican archivos de código, tests, configuración ni dependencias por esta historia.
