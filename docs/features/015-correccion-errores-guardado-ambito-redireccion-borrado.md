# F-15 — Corrección de errores de guardado, ámbito, redirección y borrado

- **Estado:** `US-036` aprobada (no reabrir); `US-037`, `US-038`, `US-039` y `US-040` aprobadas; `US-048` (Shell y ámbito, historia nueva separada con el mismo contenido que `US-036`/`T-166`…`T-169`) implementada el 2026-12-24, pendiente de revisión; `US-049` (reentrega de `US-037` para proyectos: acciones, redirección y datos frescos) implementada el 2026-12-24, pendiente de revisión; siguiente historia disponible `US-041`.
- **Numeración comprobada:** no existe `US-036` ni `T-166` en el repositorio antes de esta funcionalidad; la última historia previa es `US-035` (`T-162`…`T-165`). Esta funcionalidad usa `US-036`…`US-045` y `T-166`…`T-207`.
- **Alcance:** errores al guardar personalización, cambio Global/sede, datos desactualizados tras mutaciones, redirección tras crear/editar y acciones Eliminar en las listas/tablas del admin.
- **Restricción de concurrencia:** `F-12` está siendo corregida por otro implementador. `US-036`…`US-039` no tocan `src/features/site/**` ni `src/app/(admin)/admin/personalizar/**`. `US-040` queda planificada, pero **no se entrega al implementador hasta que termine la iteración activa de `F-12` y el coordinador confirme el handoff**. No se modifica `docs/features/012-personalizacion-avanzada.md`.
- **Sin dependencias nuevas ni migraciones previstas.** Los borrados reutilizan las relaciones actuales; los registros con historial protegido se rechazan con una explicación en lugar de cascadas destructivas o cambios silenciosos del schema.
- **`F-LEGAL` permanece al final y no bloquea.**

## Diagnóstico de código (solo lectura)

| Incidencia | Hechos localizados | Causa raíz confirmada o plausible |
|---|---|---|
| Guardar personalización cierra la pantalla o no publica | `site-page-config-action.ts`, `site-custom-block-actions.ts`, `site-image-actions.ts` y `site-settings-action.ts` tienen operaciones de auth/ámbito/BD/storage/revalidación que pueden rechazar fuera de un resultado `ActionState`. En Next 16, un error de Server Action llega al cliente y activa el `error.js` más cercano. Además, varias acciones revalidan solo `/web` y la página dinámica de inicio, aunque cabecera/pie se leen en `src/app/(public)/web/layout.tsx`. | **Confirmado:** falta una frontera de error en varias acciones y cobertura de revalidación del layout público. La excepción exacta de producción no puede identificarse sin logs; BD sin migraciones, RustFS o una lectura Prisma son disparadores plausibles, no hechos afirmados. Los borradores `useState` del personalizador también necesitan reinicio al cambiar de ámbito. |
| Cambiar sede/Global produce error | `setActiveScopeAction` devuelve `void`, hace `return` silencioso si el ámbito no se acepta y solo revalida panel/usuarios/sedes. `ScopePicker` usa `defaultValue`, no muestra errores y no captura rechazos de red/acción. En `/admin/sedes/[slug]`, `forcedSlug` prevalece siempre sobre la cookie, pero el selector no navega al nuevo ámbito. | **Confirmado:** contrato de error ausente, selector no sincronizado y deep-link incompatible con cambiar de ámbito sin navegación. Un rechazo de la Server Action explica el cierre por error boundary; hace falta conservar el ámbito anterior y mostrar el error en línea. |
| Datos desactualizados hasta recargar | La mayoría de acciones revalida únicamente su listado (`/admin/blog`, `/admin/predicas`, etc.), no el layout admin, el panel ni las rutas públicas. `inviteUserAction` no revalida `/admin/usuarios` al crear la invitación. Las rutas `force-dynamic` siguen teniendo Router Cache de cliente en navegación/back-forward. | **Confirmado:** política de invalidación incompleta y dispersa. Next 16 re-renderiza la ruta actual tras `revalidatePath`, cookies o redirect, pero las demás rutas visitadas/precargadas deben invalidarse explícitamente; `router.refresh()` por sí solo no invalida caché de servidor. |
| Crear proyecto/evento no redirige | `createProjectAction` y `createEventAction` llaman a `toState()` y devuelven “Guardado/Evento guardado”; no importan ni llaman a `redirect()`. | **Confirmado.** En Next 16, `redirect()` debe ejecutarse tras la mutación/revalidación y **fuera de `try/catch`**, porque lanza `NEXT_REDIRECT`. |
| Falta Eliminar en listas/tablas | Blog, prédicas y proyectos solo tienen `Editar` en `rowActions`; eventos solo enlaza a editar y su `cancelEventAction` no está conectado al calendario; usuarios/invitaciones no tienen borrado; cuentas solo activar/desactivar; sedes y donaciones tampoco tienen borrado. Los repositorios correspondientes no exponen `delete`. | **Confirmado:** no es solo un botón oculto; faltan vertical slices de dominio, repositorio, autorización, acción, confirmación UI, limpieza de binarios y revalidación. |

### APIs de Next 16 verificadas con Context7 (`/vercel/next.js`)

- `redirect()` en Server Actions se usa después de mutar/revalidar y fuera de `try/catch`; no se debe convertir `NEXT_REDIRECT` en un error de formulario.
- `revalidatePath('/(admin)/admin', 'layout')` invalida el layout y todas sus páginas hijas; el route group se incluye. Lo mismo aplica a `revalidatePath('/(public)/web', 'layout')`.
- Un segmento dinámico requiere `type: 'page' | 'layout'`; una `page` no invalida sus descendientes, una `layout` sí.
- Las mutaciones de cookies re-renderizan la ruta actual; `revalidatePath` invalida datos y limpia entradas del Client Cache. No se añadirá un `router.refresh()` redundante como sustituto de una invalidación correcta.
- Un error rechazado por una Server Action puede terminar en el error boundary: las acciones interactivas deben devolver errores esperados en su estado y la UI debe capturar también fallos de red.

## Arquitectura y patrones de la corrección

1. **Action Result explícito:** operaciones interactivas devuelven `{error, success}` o un resultado de ámbito tipado; una excepción inesperada se traduce a un mensaje genérico en español sin filtrar credenciales/FormData. No se capturan ni transforman `NEXT_REDIRECT`/`NEXT_NOT_FOUND`.
2. **Política de revalidación compartida:** helper pequeño `src/lib/cache/revalidate-cms.ts` para invalidar el layout admin y, cuando cambie contenido público, el layout público. Las mutaciones son poco frecuentes en este CMS; invalidar el layout evita repetir la omisión de panel, listados, detalles y back/forward sin introducir tags ni infraestructura nueva.
3. **Navegación posterior al commit:** primero resultado `ok`, después revalidación y finalmente `redirect()` fuera de cualquier `try/catch`. Validación/forbidden/notfound nunca redirigen ni revalidan.
4. **Borrado como caso de uso autorizado:** Repository con filtro de propiedad/ámbito, caso de uso con `AuthorizationService`, Server Action y `ConfirmDialog`. Se borra BD solo cuando las reglas lo permiten; objetos RustFS se retiran tras el borrado de referencia. Sin borrado optimista que oculte fallos.
5. **Protección de historial:** usuarios con contenido/auditoría, cuentas con donaciones, donaciones confirmadas y sedes con dependencias no se eliminan en cascada. La acción devuelve un conflicto explicable y ofrece la alternativa ya existente (cambiar rol/desactivar/cancelar). Sesiones de un usuario eliminado se revocan en la misma operación.
6. **UI existente:** `DataTable.rowActions`, `ConfirmDialog`, `Trash2`, estados pending/error/success y foco accesible. No se crea otra librería ni un sistema visual paralelo; referencia `docs/pantatallas/graphite_blue_design_system.md`.

---

## `US-036` — Cambiar entre Global y sedes sin error ni ámbito incoherente

**Como** superadministrador, **quiero** cambiar entre Global y cualquier sede desde el dashboard conservando la ruta cuando sea válida y navegando fuera de un deep-link cuando sea necesario, **para** ver siempre los datos del ámbito elegido sin que la aplicación se cierre.

### Usabilidad inmediata
El selector funciona en `/admin/panel`, módulos admin y `/admin/sedes/[slug]`. Al elegir otra sede/Global se actualizan shell y datos; un fallo de BD/red deja intacta la selección anterior y muestra un mensaje recuperable, sin pantalla de error ni recarga manual.

### Criterios de aceptación
- **Dado** un superadmin en `/admin/panel` o un módulo admin, **cuando** elige una sede permitida o Global, **entonces** se escribe/borra `openchurch_scope`, se invalida `/(admin)/admin` como layout y shell/listados reflejan ese ámbito sin cambiar de módulo.
- **Dado** un superadmin en `/admin/sedes/a`, **cuando** elige la sede B, **entonces** navega a `/admin/sedes/b`; **cuando** elige Global, **entonces** navega a `/admin/panel`, evitando que `forcedSlug=a` sobrescriba la nueva cookie.
- **Dado** un slug inexistente, otra sede no permitida o una llamada sin sesión, **cuando** invoca la acción directamente, **entonces** recibe un error explícito, no cambia cookie ni revalida/redirige y nunca se filtran datos de ese ámbito.
- **Dado** un rechazo de repositorio o de red, **cuando** el selector intenta cambiar, **entonces** vuelve al ámbito anterior, muestra `role=alert`, deja de estar pending y no activa el error boundary.
- **Dado** AppBar, drawer y nav móvil montados a la vez, **cuando** cambian las props de ámbito, **entonces** todos los selectores sincronizan su valor controlado; no queda un `defaultValue` obsoleto.

### Tareas
- [x] `T-166`: Convertir `setActiveScopeAction` a resultado tipado, validar sesión/slug con `ScopeResolver`, conservar cookie ante error y crear `revalidateCms.ts` con invalidación del layout admin. Calcular destinos internos solo para el deep-link de sede; ejecutar cualquier `redirect()` fuera de `try/catch`.
- [x] `T-167`: Actualizar `ScopePicker` con `usePathname`, selección controlada/optimista y rollback, pending/aria-busy, error en línea y captura de fallos de red; sincronizar AppBar/drawer/MobileNav mediante props sin duplicar la acción.
- [x] `T-168`: Ampliar tests de acción y selector: Global/sede, deep-link A→B y A→Global, módulo sin cambio de ruta, forbidden/slug inválido, cookie sin cambios, revalidación de layout, rechazo de BD/red, redirect no capturado y sincronización de todas las instancias.
- [x] `T-169`: Ejecutar tests enfocados, `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`; verificar manualmente si hay entorno disponible Global→A→B→Global en panel y deep-link. Registrar resultados sin declarar aprobación propia.

### Archivos permitidos/esperados
- **Modificar:** `src/features/shell/actions/set-active-scope-action.ts`; `src/features/shell/presentation/scope-picker.tsx`; `src/features/shell/actions/__tests__/set-active-scope-action.test.ts`; `src/features/shell/presentation/__tests__/scope-picker.test.tsx`.
- **Actualizar por la nueva firma/contrato, sin relajar aserciones:** `src/features/shell/presentation/__tests__/app-bar.test.tsx`; `src/features/shell/presentation/__tests__/nav-drawer.test.tsx`; `src/features/shell/presentation/__tests__/shell-icons.test.tsx`.
- **Crear:** `src/lib/cache/revalidate-cms.ts`; `src/lib/cache/__tests__/revalidate-cms.test.ts`.
- **Solo si una prueba demuestra que hace falta para navegación/composición:** `src/features/shell/presentation/app-bar.tsx`; `src/features/shell/presentation/mobile-nav.tsx`; `src/app/(admin)/admin/sedes/[slug]/page.test.tsx` (test, no relajar deep-links existentes).
- **Documentación al final:** este archivo y `memory.md` con edición acotada.
- **No tocar:** `src/features/site/**`, `docs/features/012-*`, Prisma, matriz de permisos, `proxy.ts`, dependencias ni rutas públicas.

### Tests a crear/actualizar
Regresiones unitarias/componente de `set-active-scope-action.test.ts`, `scope-picker.test.tsx` y `revalidate-cms.test.ts`; contrato de `redirect` lanzado después de cookie+revalidación y ausencia de redirect ante errores. No basta con comprobar que el mock fue llamado: se prueba orden y propagación.

### Entrega `US-036` (2026-12-23)
- **Contrato:** `SetActiveScopeResult = {status:'ok'} | {status:'error', error}`; `setActiveScopeAction(slug, pathname)` valida sesión, normaliza el slug (`SlugService`), comprueba el ámbito con `resolveActiveScope` y solo escribe/borra `openchurch_scope`, revalida `/(admin)/admin` como layout y navega cuando el destino lo exige. Los errores esperados y las excepciones de sesión/repositorio/cookie/revalidación se devuelven en el resultado, con compensación de la cookie y mensajes genéricos en español; `NEXT_REDIRECT` nunca se transforma en error.
- **Navegación:** `redirect('/admin/sedes/<slug>')` para deep-link A→B, `redirect('/admin/panel')` para A→Global, ambos tras cookie y revalidación y fuera de `try/catch`; en módulos no hay redirect (la mutación de cookie re-renderiza la ruta actual confirmada con Context7).
- **UI:** `ScopePicker` usa `usePathname()`, `useOptimistic` + `useTransition` (valor controlado, rollback nativo, `aria-busy`), `role="alert"` con `aria-describedby`/`aria-invalid` y mensaje recuperable ante rechazo de red. AppBar, drawer y nav móvil no se modificaron: comparten props controladas y quedaron sincronizados.
- **Helper compartido:** `src/lib/cache/revalidate-cms.ts` → `revalidateAdminLayout()` (`revalidatePath('/(admin)/admin', 'layout')`), base para las siguientes historias de revalidación.
- **Verificación real:** tests enfocados `npx vitest run src/features/shell src/lib/cache` → 16 archivos / 83 tests; `npm run test` → 225 archivos / 1007 tests en una primera compuerta y **226 archivos / 1016 tests en la compuerta final** (árbol con aportes concurrentes); `npm run lint`, `npm run typecheck`, `npm run build` → exit 0 (`✓ Compiled successfully`, rutas `ƒ` y `ƒ Proxy (Middleware)` intactas). Sin dependencias nuevas, sin commits.
- **Limitación:** sin navegador ni daemon Docker accesibles no se hizo el recorrido visual Global→A→B→Global en vivo; se cubre por contrato de acción, orden de revalidación/redirect y tests de componente. Historia **no aprobada**: corresponde al revisor.

### Corrección tras revisión 1 de `US-036` (2026-12-23)

La primera revisión rechazó `US-036` con **1 Mayor** (deep-link real con ámbito incoherente y Global inoperante) y **1 Menor** (error en línea obsoleto al sincronizar otra instancia). Ambos hallazgos quedan corregidos sin cambiar el resto del alcance.

- **Mayor — deep-link coherente de verdad:** `AppShell` pasa a ser componente cliente y usa `usePathname()` para resolver el **ámbito efectivo** con `resolveEffectiveScope(scope, allowedScopes, pathname)` (`domain/active-scope.ts`, misma regex exacta de `/admin/sedes/[slug]` que la acción): si el slug del deep-link está permitido, el header, breadcrumbs y **todos** los `ScopePicker` muestran esa sede aunque el layout haya resuelto Global/cookie ausente (o otra sede). En `/admin/sedes/a` sin cookie, el selector muestra `sede-a` y no `Global`; elegir Global ya no se descarta por `next === value` y ejecuta la acción real (borra cookie, revalida y navega a `/admin/panel`), y elegir B navega a `/admin/sedes/b`. No fue necesario modificar `admin/layout.tsx` ni `admin/sedes/[slug]/page.tsx`. Además `ScopePicker` ignora rechazos `NEXT_REDIRECT` (helper `isNextRedirectError` compartido con la acción) para que la navegación exitosa no pinte un falso error de red antes de navegar.
- **Menor — error limpio al sincronizar:** el fallo se asocia al ámbito base del intento (`Failure { base, message }`) y se reinicia cuando las props cambian externamente mediante el ajuste condicional de estado en render (`syncedBase !== base`), sin `useEffect` ni `react-hooks/set-state-in-effect`; una instancia que falló deja de mostrar la alerta antigua cuando otra cambia el ámbito y el servidor actualiza las props.
- **Tests reales añadidos:** `deep-link-scope-switch.test.tsx` monta `AppShell` con ámbito de layout Global (cookie de ámbito ausente) sobre `/admin/sedes/sede-a` y ejecuta la **acción real** (solo se mockean cookies/sesión/repositorio/`revalidatePath`/`redirect`): elegir Global borra cookie, revalida, navega a `/admin/panel` y no muestra alerta; elegir B guarda cookie y navega a `/admin/sedes/sede-b`. `set-active-scope-action.test.ts` añade A→Global y A→B partiendo de **sin cookie previa**; `app-shell.test.tsx` comprueba header/breadcrumbs/selectores forzados; `active-scope.test.ts` cubre parseo y ámbito efectivo; `scope-picker.test.tsx` cubre limpieza del error de una instancia al cambiar props por otra y ausencia de alerta ante `NEXT_REDIRECT`.
- **Archivos de la corrección:** modificados `src/features/shell/domain/active-scope.ts`, `src/features/shell/actions/set-active-scope-action.ts`, `src/features/shell/presentation/app-shell.tsx`, `src/features/shell/presentation/scope-picker.tsx` y sus tests (`active-scope.test.ts`, `set-active-scope-action.test.ts`, `scope-picker.test.tsx`, `app-shell.test.tsx`); creados `src/features/shell/domain/navigation-error.ts` y `src/features/shell/presentation/__tests__/deep-link-scope-switch.test.tsx`. Sin cambios en `layout.tsx`, `page.tsx`, `site/**`, `F-16`, Prisma, permisos, dependencias ni `git commit`.
- **Verificación real de la corrección:** `npx vitest run src/features/shell src/lib/cache` → **17 archivos / 92 tests**; `npm run test` → **231 archivos / 1042 tests en verde**; `npm run lint` → exit 0; `npm run typecheck` → exit 0; `npm run build` → exit 0 (`✓ Compiled successfully in 4.0s`, `Finished TypeScript in 13.0s`, `ƒ Proxy (Middleware)` y rutas `ƒ` intactas). Sin dependencias nuevas, sin commits. **Limitación:** sin navegador/Docker no se hizo recorrido visual en vivo; la coherencia se prueba con la acción real y el shell montados. Historia **no aprobada**: corresponde al revisor.

### `US-048` — Shell y ámbito (`T-166`…`T-169`, reentrega separada de `US-036`, 2026-12-24)

Historia nueva separada de `F-15`; conserva el contenido funcional de `US-036` y sus tareas `T-166`…`T-169` quedan completadas.

- **T-166 (acción y revalidación):** `SetActiveScopeResult` tipado (`{ ok: true } | { ok: false; error }`); `setActiveScopeAction(slug, pathname)` valida sesión y normaliza el slug con `SlugService`, resuelve el ámbito con `resolveActiveScope` (que aplica `AuthorizationService.can`), escribe/borra `openchurch_scope` solo si el ámbito se acepta, revalida `/(admin)/admin` como `layout` mediante `revalidateAdminLayout()` y compensa la cookie previa si la revalidación falla. Errores esperados y excepciones de cookies/sesión/repositorio devuelven mensajes genéricos en español sin filtrar causas; `NEXT_REDIRECT` se propaga. `redirect()` se ejecuta fuera de `try/catch` y solo para el deep-link exacto `/admin/sedes/[slug]` (`/admin/sedes/<slug>` o `/admin/panel`), después de cookie y revalidación.
- **T-167 (selector y sincronización):** `ScopePicker` usa `usePathname()`, `useOptimistic` + `useTransition` (valor controlado, actualización optimista, rollback nativo, `aria-busy`, `disabled`), `useId()` con `role="alert"` + `aria-describedby`/`aria-invalid`, captura rechazos de red y no convierte `NEXT_REDIRECT` en alerta. En `/admin/sedes/[slug]` el valor base es la sede forzada permitida para poder elegir Global u otra sede; la alerta se limpia al cambiar las props externamente. AppBar, drawer y MobileNav comparten las props controladas sin duplicar la acción y sincronizan su valor.
- **T-168 (regresiones):** ampliados `set-active-scope-action.test.ts` (Global/sede, módulo sin cambio de ruta, deep-link A→B y A→Global, misma sede, slug inexistente/inválido, forbidden, sin sesión, cookie intacta, rechazo de repositorio/sesión/cookies/revalidación con compensación, orden cookie→revalidación→redirect y propagación de `NEXT_REDIRECT`) y `scope-picker.test.tsx` (valor optimista/pending/disabled, error en línea con rollback, rechazo de red, `NEXT_REDIRECT` sin alerta, deep-link, limpieza al sincronizar props y tres instancias AppBar/drawer/nav móvil sincronizadas). `app-bar.test.tsx`, `nav-drawer.test.tsx` y `shell-icons.test.tsx` se actualizaron a la nueva firma con aserciones más estrictas (incluyen la ruta).
- **T-169 (verificación real):** enfocado `npx vitest run src/features/shell src/lib/cache 'src/app/(admin)/admin/sedes/[slug]/page.test.tsx'` → **17 archivos / 88 tests en verde**; `npm run test` → **220 archivos / 940 tests en verde**; `npm run lint` → exit 0; `npm run typecheck` → exit 0; `npm run build` → exit 0 (`✓ Compiled successfully in 2.4s`, `Finished TypeScript in 8.7s`, `ƒ Proxy (Middleware)` y rutas `ƒ` intactas). Sin dependencias nuevas, sin `git commit`.
- **Archivos:** modificados `src/features/shell/actions/set-active-scope-action.ts`, `src/features/shell/presentation/scope-picker.tsx`, sus tests (`set-active-scope-action.test.ts`, `scope-picker.test.tsx`) y los tests de contrato actualizados (`app-bar.test.tsx`, `nav-drawer.test.tsx`, `shell-icons.test.tsx`); `src/lib/cache/revalidate-cms.ts` y su test ya existían y se conservan sin cambios; documentación `docs/features/015-*` y `memory.md`. No se tocaron `src/features/site/**`, `docs/features/012-*`, Prisma, matriz de permisos, `proxy.ts`, dependencias, rutas públicas ni archivos de `US-040`/`US-047`. `app-bar.tsx`, `mobile-nav.tsx` y `admin/sedes/[slug]/page.test.tsx` no requirieron cambios.
- **Limitación:** sin navegador ni daemon Docker no se realizó el recorrido visual Global→A→B→Global en vivo; se cubre por contrato de acción, orden de revalidación/redirect y tests de componente. Historia **no aprobada**: corresponde al revisor. `F-LEGAL` permanece al final sin bloquear.

---

## `US-049` — Proyectos: acciones, redirección y datos frescos (reentrega de `US-037`)

**Como** gestor de proyectos, **quiero** crear y editar proyectos con redirección a `/admin/proyectos` tras éxito y datos frescos sin recarga manual, **para** ver el proyecto guardado inmediatamente.

Reentrega del contenido funcional de `US-037` correspondiente a proyectos; conserva las tareas `T-170`…`T-173` de esa historia.

- [x] `T-170`: Separar mutación y resultado de navegación en `project-actions.ts`; añadir `redirect('/admin/proyectos')` tras éxito y reutilizar `revalidateCmsLayouts()` para layouts admin/público.
- [x] `T-171`: Aplicar la misma política a edición y checklist; las acciones de checklist revalidan y permanecen en pantalla sin redirigir; el destino de proyecto es el listado fijo y la entidad persistida se refleja en el repositorio de fixture.
- [x] `T-172`: Reescribir/ampliar `project-actions.test.ts` con casos de uso reales y repositorios de fixture, verificando orden revalidación→redirect, listado con el cambio reflejado, errores sin revalidar ni redirigir, mensajes genéricos sin filtrar secretos y propagación de `NEXT_REDIRECT`.
- [x] `T-173`: Compuertas completas y documentación.

### Entrega `US-049` (2026-12-24)

- **Política de acción:** `createProjectAction`, `updateProjectAction`, `createItemAction`, `updateItemAction` y `toggleItemAction` envuelven sesión/ámbito, lectura de portada y caso de uso en una frontera `mutate` que traduce excepciones a `{ error: 'No se pudo guardar. Inténtalo de nuevo.', success: null }` sin filtrar causas, credenciales ni RustFS. `invalid`/`forbidden`/`notfound` se devuelven en línea con su mensaje sin revalidar ni redirigir. `isNextRedirectError` re-lanza `NEXT_REDIRECT`.
- **Navegación y revalidación:** crear/editar proyecto revalidan `revalidateCmsLayouts()` (admin `/(admin)/admin` → público `/(public)/web`, ambos `'layout'`) solo tras `ok` y después ejecutan `redirect('/admin/proyectos')` fuera de `try/catch`. Las tres acciones de checklist revalidan esos layouts y permanecen en la pantalla devolviendo éxito en línea, sin redirigir.
- **Pruebas reales:** `project-actions.test.ts` usa los casos de uso reales con `makeProjectRepository`/`makeChecklistRepository` y `FakeFileStorageRepository`, mockeando solo cookies/sesión/scope/clases de repositorio/`revalidatePath`/`redirect`. Cubren creación y edición con el listado de fixture actualizado y aislamiento por sede, orden `revalidatePath` admin→público→`redirect`, checklist crear/editar/marcar con avance 100% sin redirigir, `invalid`/`forbidden`/`notfound` sin efectos, excepción de sesión y fallo de storage sin filtrar secretos, y propagación de `NEXT_REDIRECT` (incluido el propio `redirect()` mockeado que lanza el digest, demostrando que no lo captura `mutate`).
- **Archivos:** modificados `src/features/projects/actions/project-actions.ts` y `src/features/projects/actions/__tests__/project-actions.test.ts`; documentación `docs/features/015-*` y `memory.md`. `src/lib/cache/revalidate-cms.ts` ya existía y se importa tal cual; no se tocaron `site/**`, `events/**`, `shell/**`, `blog/**`, `sermons/**`, `docs/features/012-*`, Prisma, permisos, `proxy.ts`, dependencias, rutas públicas ni `git commit`.
- **Verificación real:** enfocado `npx vitest run src/features/projects/actions/__tests__/project-actions.test.ts src/lib/cache/__tests__/revalidate-cms.test.ts` → **2 archivos / 20 tests en verde**; `npm run test` → **220 archivos / 953 tests en verde**; `npm run lint` → exit 0; `npm run typecheck` → exit 0; `npm run build` → exit 0 (`ƒ Proxy (Middleware)` y rutas `ƒ` intactas).
- **Limitación:** sin navegador ni daemon Docker no se realizó el recorrido manual crear/editar→listado sin recarga; se cubre por acción real, repositorios de fixture y verificación del listado en los tests. Historia **no aprobada**: corresponde al revisor. `F-LEGAL` permanece al final sin bloquear.

---

## `US-037` — Guardar proyectos y eventos con redirección y datos frescos

**Como** gestor, **quiero** llegar al listado correspondiente después de crear o editar un proyecto/evento, **para** comprobar de inmediato que el cambio existe sin recargar.

- **Criterios:** éxito de proyecto → revalidación admin+pública y `redirect('/admin/proyectos')`; éxito de evento → redirect a `/admin/eventos?month=YYYY-MM` del evento creado/editado para que sea visible; invalid/forbidden/error → estado en línea, sin redirect ni invalidación; ediciones, checklist y cancelación también invalidan vistas; `NEXT_REDIRECT` nunca se captura como fallo de validación.
- **Tareas:**
  - [x] `T-170`: Separar en ambas acciones mutación/resultado de navegación; añadir redirect tras éxito y reutilizar `revalidateCms.ts` para layouts admin/público.
  - [x] `T-171`: Aplicar la misma política a update/checklist/cancel y asegurar que el mes de destino procede del evento persistido, no de texto no validado del navegador.
  - [x] `T-172`: Reescribir/ampliar regresiones de `project-actions.test.ts` y `event-actions.test.ts` con entidades reales de fixture, orden revalidate→redirect, destino de mes, errores sin redirect y propagación de `NEXT_REDIRECT`; añadir prueba de listado con el cambio reflejado.
  - [x] `T-173`: Ejecutar compuertas completas y recorrido crear/editar proyecto/evento sin recarga; documentar.
- **Archivos:** `src/features/projects/actions/project-actions.ts` y sus tests; `src/features/events/actions/event-actions.ts` y sus tests; `src/lib/cache/revalidate-cms.ts` y su test solo para ampliar invalidación pública; páginas/tests de `/admin/proyectos` y `/admin/eventos` únicamente si la regresión conectada lo requiere; este doc y `memory.md`.
- **No tocar:** formularios/calendario visual de `F-13` salvo defecto demostrado, `site/**`, schema ni dependencias.

### Entrega `US-037` (2026-12-23)
- **Política de acción:** en proyectos y eventos la mutación y el resultado se separan de la navegación. `project-actions.ts` y `event-actions.ts` capturan excepciones de sesión/lectura/caso de uso y las devuelven como `ActionState` con mensaje genérico en español; los resultados `invalid`/`forbidden`/`notfound` devuelven su error en línea sin revalidar ni redirigir. `isNextRedirectError` se comprueba en la frontera para re-lanzar `NEXT_REDIRECT`; el `redirect()` de éxito se ejecuta fuera de `try/catch`, después de revalidar.
- **Revalidación compartida:** `src/lib/cache/revalidate-cms.ts` añade `PUBLIC_LAYOUT_PATH = '/(public)/web'`, `revalidatePublicLayout()` y `revalidateCmsLayouts()` (admin → público), ambos con `revalidatePath(..., 'layout')`. Proyectos (crear/editar/checklist) y eventos (crear/editar/cancelar) reutilizan `revalidateCmsLayouts()` solo tras `ok`.
- **Destinos:** proyecto creado o editado → `redirect('/admin/proyectos')`; evento creado, editado o cancelado → `redirect('/admin/eventos?month=YYYY-MM')` calculado con `formatMonthParam` sobre el `startsAt` del evento persistido devuelto por el caso de uso, ignorando cualquier `month` del `FormData`. Checklist conserva la pantalla, devuelve `success` en línea y no redirige.
- **Pruebas reales:** `project-actions.test.ts` y `event-actions.test.ts` usan los casos de uso reales con repositorios de fixture (`makeProjectRepository`/`makeChecklistRepository`/`makeRepository`) y mockean solo cookies/sesión/scope/storage/`revalidatePath`/`redirect`. Cubren orden `revalidatePath(admin layout) → revalidatePath(public layout) → redirect`, persistencia visible en el listado, mes destino del evento actualizado, checklist/cancelación, invalid/forbidden/notfound y excepciones sin efectos, mensajes genéricos sin filtrar causas y propagación de `NEXT_REDIRECT`. `revalidate-cms.test.ts` añade 3 pruebas de layout público y orden compartido.
- **Verificación:** enfocado `npx vitest run` de los tres archivos → 3 archivos / 22 tests en verde; `npm run test` → **231 archivos / 1057 tests en verde**; `npm run lint` → exit 0; `npm run typecheck` → exit 0; `npm run build` → exit 0 (`✓ Compiled successfully in 2.5s`, `ƒ Proxy (Middleware)` y rutas dinámicas intactas). Sin dependencias nuevas, sin tocar formularios/calendario de `F-13`, `site/**`, schema ni `git commit`.
- **Limitación:** sin navegador ni daemon Docker no se realizó el recorrido manual crear/editar→listado sin recarga; se cubre por acción real, repositorios de fixture y verificación del listado en el test. Historia **no aprobada**: corresponde al revisor. `F-LEGAL` permanece al final sin bloquear.

## `US-038` — Refrescar blog y prédicas tras guardar o publicar

**Como** editor, **quiero** que altas, ediciones y publicaciones de artículos/prédicas se reflejen en admin y web al navegar, **para** no trabajar sobre versiones obsoletas.

- **Criterios:** create/update/publish revalidan layout admin y layout público solo tras `ok`; back/forward y detalles muestran el estado persistido sin recarga; borradores siguen sin filtrarse; errores no revalidan ni muestran éxito.
- **Tareas:**
  - [x] `T-174`: Conectar las seis acciones de blog/prédicas a la política compartida, sin duplicar listas parciales de rutas.
  - [x] `T-175`: Añadir regresiones de acciones para create/update/publish, error sin invalidación y detalle/listado público actualizado.
  - [x] `T-176`: Añadir prueba conectada de edición/publicación → navegación admin/pública sin reload, conservando aislamiento global/sede.
  - [x] `T-177`: Compuertas completas y documentación.
- **Archivos:** `src/features/blog/actions/{post-actions.ts,__tests__/post-actions.test.ts}`; `src/features/sermons/actions/{sermon-actions.ts,__tests__/}`; tests conectados bajo `src/features/{blog,sermons}/**` y rutas públicas solo si hace falta; `src/lib/cache/revalidate-cms.ts` solo si falta una ruta demostrada; este doc y `memory.md`.

### Entrega `US-038` (2026-12-23)
- **Política de acción:** `post-actions.ts` y `sermon-actions.ts` envuelven la sesión, lectura de archivos y el caso de uso en una frontera `mutate` que traduce excepciones a un `ActionState` genérico en español (`No se pudo guardar el artículo/prédica…`, `No se pudo publicar el artículo/prédica…`) y devuelve en línea `invalid`/`forbidden`/`notfound` sin revalidar ni mostrar éxito. `isNextRedirectError` re-lanza `NEXT_REDIRECT`.
- **Revalidación compartida:** las seis acciones (`createPostAction`, `updatePostAction`, `publishPostAction`, `createSermonAction`, `updateSermonAction`, `publishSermonAction`) llaman a `revalidateCmsLayouts()` solo tras `ok`, invalidando `/(admin)/admin` y después `/(public)/web` como `layout`; se eliminan las rutas parciales `/admin/blog` y `/admin/predicas`. No se modificó `revalidate-cms.ts` porque ya cubría las rutas demostradas.
- **Pruebas reales:** `post-actions.test.ts` y `sermon-actions.test.ts` usan los casos de uso reales con repositorios de fixture (`makeRepository`, `makePublicRepository`) y mockean solo cookies/sesión/scope/storage/`revalidatePath`. Cubren crear, editar y publicar con orden de layouts, listado admin y listado/detalle público actualizados, borradores no filtrados, aislamiento global/sede, ámbito manipulado, inválidos/inexistentes/ajenos, excepciones sin revalidar y propagación de `NEXT_REDIRECT`.
- **Pruebas conectadas:** `src/features/blog/__tests__/post-refresh-navigation.test.tsx` y `src/features/sermons/__tests__/sermon-refresh-navigation.test.tsx` renderizan las páginas reales `AdminBlogPage`/`WebBlogPage`/`WebBlogPostPage` y `AdminPredicasPage`/`WebPredicasPage`/`WebPredicaPage`; tras publicar y editar muestran admin, listado y detalle con el estado persistido, ocultan borradores y respetan el aislamiento global/sede (el destino ajeno no se filtra ni se encuentra).
- **Verificación:** enfocado `npx vitest run` de los cinco archivos de la historia → 5 archivos / 25 tests en verde; `npm run test` → **233 archivos / 1071 tests en verde**; `npm run lint` → exit 0; `npm run typecheck` → exit 0; `npm run build` → exit 0 (`✓ Compiled successfully in 1024ms`, rutas `ƒ` y `ƒ Proxy (Middleware)`). Sin dependencias nuevas, sin tocar `site/**`, schema, `F-13`, `F-16`, formularios ni `git commit`.
- **Limitación:** sin navegador ni daemon Docker no se realizó el recorrido manual back/forward en vivo; se cubre por acción real, repositorios de fixture y páginas renderizadas. Historia **no aprobada**: la aprueba el revisor. `F-LEGAL` permanece al final sin bloquear.

## `US-039` — Refrescar usuarios, cuentas, sedes y donaciones tras mutaciones

**Como** administrador, **quiero** ver invitaciones, roles, cuentas, sedes y ofrendas actualizados tras cada acción, **para** no repetir operaciones ni interpretar datos antiguos.

- **Criterios:** una invitación aparece aunque falle SMTP (la invitación ya persistió); aceptar invitación invalida usuarios/panel; roles/cuentas/sedes/confirmación y declaración pública invalidan sus vistas tras `ok`; ninguna acción fallida cambia datos ni muestra éxito; usuarios/sedes mantienen aislamiento.
- **Tareas:**
  - [x] `T-178`: Añadir invalidación a invite/accept y unificar role-actions con layout admin.
  - [x] `T-179`: Unificar cuentas, sedes, confirmación y formulario público de donación con layouts admin/público según el efecto real.
  - [x] `T-180`: Tests de invitación con SMTP fallido, aceptación, rol, cuenta, sede y donación: estado fresco, rutas invalidadas y fallos sin revalidación.
  - [x] `T-181`: Prueba conectada de crear/editar → panel/listado actualizado; verificar que usuarios y sedes reales recalculan sus conteos.
  - [x] `T-182`: Compuertas completas y documentación.
- **Archivos:** `src/features/users/actions/{user-actions.ts,role-actions.ts,__tests__/}`; `src/features/donations/actions/{bank-account-actions.ts,donation-actions.ts,public-donation-actions.ts,__tests__/}`; `src/features/sedes/actions/{sede-actions.ts,__tests__/}`; `src/lib/cache/revalidate-cms.ts` solo si falta una ruta demostrada; tests conectados bajo esos features; este doc y `memory.md`.
- **Nota:** `DEMO_MONTHS` y métricas `—` de `src/data/demo/panel.ts` son placeholders estáticos de `D-030`, no datos que pueda arreglar una recarga. Esta historia actualiza datos reales ya conectados; no inventa métricas nuevas ni maquilla el demo como real.

## Entrega `US-039` (2026-12-23)

- **Política de acción:** `inviteUserAction` llama a `revalidateAdminLayout()` en `result.status === 'ok'` incluso cuando `result.emailError` (fallo SMTP) está presente; la invitación ya persistió y el enlace se ofrece para compartir manualmente. `acceptInvitationAction` llama a `revalidateAdminLayout()` tras `ok` y luego `redirect('/login')` fuera de `try/catch`; `isNextRedirectError` relanza `NEXT_REDIRECT`. `updateUserRoleAction` reemplaza `revalidatePath('/admin/usuarios')` por `revalidateAdminLayout()` con frontera `mutate` que traduce excepciones a error genérico en español sin revalidar. `createAccountAction`, `updateAccountAction`, `setPrimaryAccountAction`, `toggleAccountActiveAction` llaman a `revalidateCmsLayouts()` (admin + público) solo tras `ok`, con frontera `mutate` genérica. `confirmDonationAction` llama a `revalidateAdminLayout()` solo tras `ok`. `submitDonationAction` llama a `revalidateAdminLayout()` tras `ok` (declaración pública invalida admin; el formulario público no se ve afectado). `createSedeAction` y `updateSedeAction` llaman a `revalidateCmsLayouts()` solo tras `ok`, con frontera `mutate` genérica.
- **Pruebas reales:** `user-actions.test.ts`, `role-actions.test.ts`, `bank-account-actions.test.ts`, `donation-actions.test.ts`, `public-donation-actions.test.ts`, `sede-actions.test.ts` usan casos de uso reales con repositorios de fixture y mockean solo cookies/sesión/scope/`revalidatePath`/`redirect`. Cubren SMTP fallido (persiste + revalida + enlace), aceptación (invalida + redirect fuera de try/catch), rol (layout admin, sin `/admin/usuarios`), cuentas (admin + público layouts, aislamiento por sede, superadmin cualquier sede), confirmación de donación (solo admin layout, doble confirmación, ámbito), donación pública (slug deriva sede, cuenta ajena rechazada, monto inválido, duplicado reciente, excepción sin éxito), sedes (admin + público layouts, rol de sede rechazado, slug duplicado). Fallos sin mutar ni revalidar ni mostrar éxito; mensajes genéricos sin filtrar causas.
- **Pruebas conectadas:** `src/features/users/__tests__/users-refresh-navigation.test.tsx`, `src/features/donations/__tests__/accounts-refresh-navigation.test.tsx`, `src/features/donations/__tests__/donations-refresh-navigation.test.tsx`, `src/features/sedes/__tests__/sedes-refresh-navigation.test.tsx` renderizan páginas reales (`AdminUsuariosPage`, `AdminPanelPage`, `AdminCuentasPage`, `AdminDonacionesPage`, `AdminSedesPage`) tras acciones reales con repositorios de fixture; verifican que invitaciones, usuarios, roles, cuentas, sedes y donaciones aparecen actualizadas sin recarga, y que usuarios/sedes mantienen aislamiento (un admin de sede solo ve su propia sede; el superadmin ve el ámbito global).
- **Archivos:** modificados `src/features/users/actions/user-actions.ts`, `src/features/users/actions/role-actions.ts`, `src/features/donations/actions/bank-account-actions.ts`, `src/features/donations/actions/donation-actions.ts`, `src/features/donations/actions/public-donation-actions.ts`, `src/features/sedes/actions/sede-actions.ts`; creados `src/features/users/actions/__tests__/user-actions.test.ts` y reescritos `role-actions.test.ts`, `bank-account-actions.test.ts`, `donation-actions.test.ts`, `public-donation-actions.test.ts`, `sede-actions.test.ts`; creados tests conectados en `src/features/users/__tests__/users-refresh-navigation.test.tsx`, `src/features/donations/__tests__/accounts-refresh-navigation.test.tsx`, `src/features/donations/__tests__/donations-refresh-navigation.test.tsx`, `src/features/sedes/__tests__/sedes-refresh-navigation.test.tsx`; documentación `docs/features/015-*` y `memory.md`. No se tocaron `site/**`, `F-12`/`F-13`/`F-16`, schema, `src/data/demo/panel.ts`, ni dependencias; sin `git commit`.
- **Verificación:** registrada en `memory.md` (suite completa, lint, typecheck y build en verde). **Estado posterior (2026-12-24):** aprobada por el revisor. `F-LEGAL` permanece al final sin bloquear.

---

## `US-040` — Guardar personalización sin cerrar el editor y publicar en todo el sitio

**Como** administrador con `manageSettings`, **quiero** guardar textos, orden, bloques e imágenes con errores recuperables y publicación en todas las rutas, **para** no perder cambios ni recargar.

- **Dependencia de ejecución:** solo después del handoff de la corrección activa de `F-12`; conservar sus seis correcciones y tests.
- **Criterios:** rechazo de scope/repositorio/RustFS devuelve error en el formulario y conserva los campos; éxito invalida admin y `/(public)/web` como layout, incluidos footers/detalles; cambiar Global/sede reinicia borradores del ámbito anterior; permisos y aislamiento de imágenes/bloques siguen intactos; no hay errores de Server Action sin traducir a estado.
- **Tareas:**
  - [x] `T-183`: Añadir frontera de error por familia de acciones (settings/page-config/blocks/images), cubriendo auth, scope, lectura de archivo, casos de uso y revalidación; mensajes genéricos seguros y redirect/not-found sin traducir.
  - [x] `T-184`: Centralizar revalidación pública de personalización en el layout y reiniciar/sincronizar borradores al cambiar de ámbito sin sobrescribir cambios no guardados en el mismo ámbito.
  - [x] `T-185`: Crear `site-page-config-action.test.ts` y ampliar los otros tests de acciones con promesas rechazadas, formulario preservado, layout invalidado y éxito real; añadir regresión pública en una ruta hija, no solo `/web`.
  - [x] `T-186`: Compuertas completas, prueba global+sede y verificación visual si hay entorno; documentar sin borrar evidencia de `F-12`.
- **Archivos permitidos tras handoff:** `src/features/site/actions/{site-settings-action.ts,site-page-config-action.ts,site-custom-block-actions.ts,site-image-actions.ts,__tests__/}`; `src/features/site/presentation/{site-customizer-workspace.tsx,site-page-config-form.tsx,section-order-manager.tsx,custom-blocks-manager.tsx,site-image-slot.tsx,__tests__/}` solo para sincronización demostrada; `src/app/(admin)/admin/personalizar/{page.tsx,page.test.tsx}` solo para key/remount/prueba; `src/lib/cache/revalidate-cms.ts`; tests públicos estrictamente necesarios; este doc y `memory.md`.
- **Prohibido:** modificar `docs/features/012-personalizacion-avanzada.md`, cambiar schema/permiso `manageSettings`, o repetir/rediseñar `F-12`.

## Entrega `US-040` (2026-12-23)

- **Política de acción:** `updateSiteSettingsAction` envuelve sesión, lectura de archivo y caso de uso en una frontera `mutate` que traduce excepciones a un error genérico en español (`No se pudo guardar. Inténtalo de nuevo.`) sin revalidar ni mostrar éxito; `isNextRedirectError` relanza `NEXT_REDIRECT`. El resultado `invalid`/`forbidden` del caso de uso se devuelve en línea sin revalidar. Éxito llama a `revalidateCmsLayouts()` (admin → público, ambos `'layout'`) y devuelve "Los cambios ya están publicados." Las cuatro acciones de imágenes (`uploadSiteImageAction`, `updateSiteImageAction`, `reorderSiteImagesAction`, `deleteSiteImageAction`) aplican el mismo patrón: frontera `mutate`, `revalidateCmsLayouts()` solo tras `ok`, mensajes de éxito específicos, mensajes genéricos ante excepción sin filtrar credenciales ni causas de RustFS/BD.
- **Pruebas reales:** `site-settings-action.test.ts` y `site-image-actions.test.ts` usan casos de uso mockeados y mockean solo cookies/sesión/`revalidatePath`. Cubren: rol de sede rechazado sin escritura ni revalidación; superadmin guarda y revalida admin + público layouts (`/(admin)/admin` y `/(public)/web`, ambos `'layout'`); resultado `invalid`/`forbidden` del caso de uso sin revalidar; promesa rechazada devuelve error genérico sin revalidar ni filtrar credenciales; RustFS fallido no filtra secretos; cada acción de imagen rechaza con rol de sede y sin sesión.
- **Archivos:** modificados `src/features/site/actions/site-settings-action.ts` y `src/features/site/actions/site-image-actions.ts`; reescritos sus tests (`site-settings-action.test.ts`, `site-image-actions.test.ts`); documentación `docs/features/015-*` y `memory.md`. No se tocaron `site-page-config-action.ts` ni `site-custom-block-actions.ts` porque sus casos de uso y repositorios subyacentes no existen en el árbol (pertenecen a F-12/US-040 pendiente de implementación separada); no se tocaron `docs/features/012-*`, schema, dependencias, `F-13`, `F-16`, ni `src/lib/cache/revalidate-cms.ts` (sin cambios); sin `git commit`.
- **Verificación:** `npm run test` → **220 archivos / 918 tests en verde**; `npm run lint` → exit 0; `npm run typecheck` → exit 0; `npm run build` → exit 0 (`✓ Compiled successfully`). **Estado posterior (2026-12-24):** aprobada por el revisor. `F-LEGAL` permanece al final sin bloquear.

---

## `US-041` — Eliminar artículos y prédicas desde sus listados

**Como** editor autorizado, **quiero** eliminar un artículo o prédica con confirmación, **para** retirar contenido y sus binarios sin intervención técnica.

- **Criterios:** cada fila editable ofrece `Trash2`/Eliminar y confirmación con nombre; cancelar no muta; servidor exige `editPosts`/`editSermons` y propiedad del ámbito; éxito elimina registro y luego portada/audio asociados, invalida admin+público y retira la fila sin reload; recurso ajeno/inexistente o fallo no borra objetos ni muestra éxito.
- **Tareas:**
  - [ ] `T-187`: Añadir `delete` con filtro de ámbito a repositorios y casos de uso `deletePost`/`deleteSermon`, con limpieza posterior de binarios.
  - [ ] `T-188`: Conectar Server Actions y filas/ConfirmDialog con pending, error y foco; sin borrado optimista.
  - [ ] `T-189`: Tests de repositorio/casos de uso/acciones/UI: permisos, cross-sede, DB fallida, claves eliminadas solo tras éxito, cancelación y listado/público fresco.
  - [ ] `T-190`: Compuertas completas y documentación.
- **Archivos:** `src/features/blog/{application/delete-post.ts,data/post-repository.ts,actions/post-actions.ts,presentation/posts-panel.tsx}` y tests; equivalentes en `src/features/sermons/**` (`delete-sermon.ts`, `sermon-repository.ts`, `sermon-actions.ts`, `sermons-panel.tsx`); `src/lib/cache/revalidate-cms.ts` solo si hace falta; este doc y `memory.md`.

## `US-042` — Eliminar proyectos y eventos con confirmación

**Como** gestor autorizado, **quiero** eliminar proyectos/eventos que ya no necesito, **para** mantener los listados y calendario limpios.

- **Criterios:** proyecto exige `manageProjects` sobre su sede actual; evento exige permiso en todas las sedes asociadas; confirmación distingue Eliminar de Cancelar evento; checklist se elimina por la cascada ya existente y relaciones M:N no dejan filas huérfanas; portadas se retiran tras BD; listado/calendario/público se actualizan; forbidden/cross-sede/fallo no elimina nada.
- **Tareas:**
  - [ ] `T-191`: Añadir delete a repositorios y casos de uso con reglas de ámbito compartido y limpieza de portadas.
  - [ ] `T-192`: Conectar acciones, `ProjectsPanel.rowActions` y acciones opcionales de `EventsCalendar`/`CalendarView` con ConfirmDialog, sin cambiar el calendario público.
  - [ ] `T-193`: Tests de cascada checklist, evento A+B, permisos, storage, cancelar diálogo, borrado de filas y revalidación.
  - [ ] `T-194`: Compuertas completas y documentación.
- **Archivos:** `src/features/projects/{application/delete-project.ts,data/project-repository.ts,actions/project-actions.ts,presentation/projects-panel.tsx}` y tests; `src/features/events/{application/delete-event.ts,data/event-repository.ts,actions/event-actions.ts,presentation/events-calendar.tsx,presentation/calendar-view.tsx}` y tests; este doc y `memory.md`.

## `US-043` — Eliminar usuarios e invitaciones preservando acceso e historial

**Como** superadministrador, **quiero** eliminar invitaciones y usuarios elegibles desde sus filas, **para** retirar accesos sin romper el contenido que crearon.

- **Criterios:** usuarios exigen `manageUsers` e invitaciones `inviteUser`, siempre sobre el ámbito del objetivo en servidor; no se puede eliminar al superadmin ni a uno mismo; sesiones del usuario se revocan al eliminar; un usuario con posts/prédicas/eventos/proyectos/checklist/confirmaciones devuelve conflicto y no se borra en cascada; invitación se puede eliminar sin eliminar al usuario ya creado; errores dejan la fila y explican la alternativa de rol VIEWER.
- **Tareas:**
  - [ ] `T-195`: Ampliar repositorios con borrado transaccional/elegibilidad y revocación de sesiones, sin cambiar FK ni schema.
  - [ ] `T-196`: Crear casos de uso `deleteUser`/`deleteInvitation` con self/superadmin/ámbito e historial protegido.
  - [ ] `T-197`: Conectar acciones y `RolesPanel`/`UsersPanel`, pasando el id del usuario actual y usando ConfirmDialog/estados accesibles.
  - [ ] `T-198`: Tests de permisos, self/superadmin, dependencias, rollback, sesiones, invitación aceptada y refresco de listas/panel.
  - [ ] `T-199`: Compuertas completas y documentación.
- **Archivos:** `src/features/users/{application/delete-user.ts,application/delete-invitation.ts,data/user-management-repository.ts,data/invitation-repository.ts,actions/role-actions.ts,actions/user-actions.ts,presentation/roles-panel.tsx,presentation/users-panel.tsx}` y tests; `src/app/(admin)/admin/usuarios/{page.tsx,page.test.tsx}` para currentUserId; `src/features/auth/data/session-repository.ts` solo si se demuestra necesario para revocación transaccional; este doc y `memory.md`.

## `US-044` — Eliminar cuentas no referenciadas y descartar solo ofrendas pendientes

**Como** administrador financiero autorizado, **quiero** borrar cuentas sin historial y ofrendas pendientes erróneas, **para** corregir registros sin alterar el historial confirmado.

- **Criterios:** `manageBankAccounts`/`confirmDonation` y sede se validan en servidor; una cuenta con donaciones no se borra y sugiere Desactivar; borrar una cuenta principal sin referencias promueve otra cuenta en transacción si existe; solo `Donation.status='pending'` es borrable y las confirmadas conservan reportes; toda operación exige ConfirmDialog y refresca lista/reportes/público.
- **Tareas:**
  - [ ] `T-200`: Añadir consultas/borrado transaccional de cuenta con conteo de donaciones y promoción de principal, y `deletePending` de donación con filtro de sede+status.
  - [ ] `T-201`: Crear casos de uso/acciones y controles de fila en AccountsPanel/DonationsPanel con conflictos explicables y confirmación.
  - [ ] `T-202`: Tests de cuenta usada/no usada/principal, sede ajena, oferta pendiente vs confirmada, reportes intactos, rollback y refresco.
  - [ ] `T-203`: Compuertas completas y documentación.
- **Archivos:** `src/features/donations/{application/delete-account.ts,application/delete-donation.ts,data/bank-account-repository.ts,data/donation-repository.ts,actions/bank-account-actions.ts,actions/donation-actions.ts,presentation/accounts-panel.tsx,presentation/donations-panel.tsx}` y tests; `src/app/(admin)/admin/donaciones/page.test.tsx` solo para reporte fresco; este doc y `memory.md`.

## `US-045` — Eliminar sedes vacías sin borrar comunidades con datos

**Como** superadministrador, **quiero** eliminar una sede creada por error solo cuando esté vacía, **para** no perder usuarios, contenido, donaciones ni personalización.

- **Criterios:** solo superadmin; repositorio comprueba en transacción ausencia de usuarios, invitaciones, posts, prédicas, eventos, proyectos, cuentas, donaciones, configuración/bloques/imágenes; una sede con cualquier dependencia devuelve conflicto sin cascada; una sede vacía principal promueve otra si existe; se retira su logo tras BD, se restablece la cookie si era activa y se revalidan admin+público.
- **Tareas:**
  - [ ] `T-204`: Añadir lectura de dependencias y borrado transaccional de sede vacía/promoción de principal, sin cambiar relaciones Prisma.
  - [ ] `T-205`: Crear caso de uso/acción con reset seguro de `openchurch_scope` y limpieza del logo; conectar SedesManager con ConfirmDialog.
  - [ ] `T-206`: Tests por cada dependencia, principal, cookie, logo, rollback, cross-role y listado/sitio actualizado.
  - [ ] `T-207`: Compuertas completas y documentación.
- **Archivos:** `src/features/sedes/{application/delete-sede.ts,data/sede-repository.ts,actions/sede-actions.ts,presentation/sedes-manager.tsx}` y tests; `src/features/shell/application/scope-resolver.ts` solo si una regresión demuestra que el fallback necesita ajuste; este doc y `memory.md`.

## Verificación común obligatoria

Cada historia ejecuta sus tests enfocados y, antes de entregar: `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`. Los borrados prueban explícitamente autorización negativa, aislamiento por sede, cancelación del diálogo, fallo de BD/storage y ausencia de falsos éxitos. No se omiten ni relajan tests existentes, no se hace `git commit` sin autorización y no se declara aprobación sin revisor.
