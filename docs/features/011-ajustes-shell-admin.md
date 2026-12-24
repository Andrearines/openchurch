# Plan — `US-029`: Admin sin nav bar duplicada y menú de usuario sin huecos en móvil

**Historia:** `US-029` — Admin sin nav bar duplicada y menú de usuario sin huecos en móvil.
**Estado:** Implementado (pendiente de revisión del revisor; **no declarado aprobado**).
**Fecha:** 2026-12-22

## Contexto

`US-024` (implementada el 2026-12-20, pendiente de revisión) añadió al admin una `NavBar` horizontal en el `AppBar` junto al sidebar persistente y al drawer móvil. Eso duplica la navegación en escritorio: sidebar + `NavBar` muestran los mismos destinos de `nav-items.ts`. Además, el ítem "Cerrar sesión" sólo existía dentro del menú de usuario (`UserMenu`) y no estaba presente como acción en el drawer móvil.

## Objetivo

En cualquier ruta `/admin/*`:

1. El `AppBar` **no renderiza** la `NavBar` horizontal (cero enlaces de navegación en la barra superior). Solo quedan marca, `ScopePicker`, `ThemeToggle` y `UserMenu` (más el disparador del drawer en móvil).
2. El sidebar persistente es la única navegación en escritorio (destinos de `nav-items.ts`, `aria-current` compartido).
3. El drawer es la navegación en móvil y contiene la acción "Cerrar sesión".
4. El ítem "Cerrar sesión" muestra `LogOut` + etiqueta visible "Cerrar sesión", `min-h-11` (≥44 px), sin `aria-current` (no está activo/seleccionado) y sin hueco vacío junto al icono. Al pulsar invoca `signOutAction` y cierra el menú/drawer.

## Decisiones aplicadas

- `D-068`: en admin `/admin/*`, la `NavBar` horizontal se retira del `AppBar`; sidebar + drawer son la única navegación; el `AppBar` conserva marca, ámbito, tema y menú de usuario.
- `D-069`: "Cerrar sesión" es una acción, no navegación: `LogOut` + etiqueta visible "Cerrar sesión", sin estado activo/seleccionado, target ≥44 px, cierra drawer/menú al ejecutarse, sin huecos visuales.

## Alcance de archivos (estricto)

**Modificados:**
- `src/features/shell/presentation/app-bar.tsx` — deja de renderizar `<NavBar />` y el `<LogoutButton />` directo (el cierre de sesión vive en `UserMenu` y ahora también en `NavDrawer`). Conserva `BrandMark`, etiqueta de ámbito, `NavDrawer`, `ScopePicker`, `UserMenu`, `ThemeToggle`.
- `src/features/shell/presentation/nav-drawer.tsx` — añade sección `aria-label="Cuenta"` con `<LogoutButton ... onClose={() => setOpen(false)} />` tras el `nav` de destinos, fuera del nav de navegación (es una acción, no un destino).
- `src/features/shell/presentation/user-menu.tsx` — pasa `onClose={() => setOpen(false)}` al `<LogoutButton />` para que el menú se cierre al cerrar sesión.
- `src/features/auth/presentation/logout-button.tsx` — añade prop opcional `onClose?: () => void` invocada en `onSubmit` del formulario (no se toca `signOutAction`).

**No modificado (revisado con `grep`):**
- `src/features/shell/presentation/nav-bar.tsx` — **se conserva**. `grep` muestra consumidores fuera de tests: solo `app-bar.tsx` (ya no lo renderiza), pero `src/test/redesign/qa-matrix.test.tsx` (US-028, fuera de alcance de esta historia) lo importa y lo testa en 3 pruebas, y `__tests__/app-shell.test.tsx` lee su fuente para el gate de `ViewTransition`. Borrarlo rompería tests que no se pueden modificar en esta historia, por lo se mantiene como componente probado, aunque sin consumidores en producción tras este cambio.
- `src/features/shell/presentation/nav-items.ts` — sola fuente de destinos; sin modificaciones.
- `src/components/ui/drawer.tsx` — ya tiene `dragToClose` (`D-067`); sin cambios.

**Tests (crear/actualizar, sin eliminar ni relajar aserciones previas):**
- `src/features/shell/presentation/__tests__/app-bar.test.tsx` — ausencia de `NavBar` en `AppBar` admin; logout vía menú de usuario.
- `src/features/shell/presentation/__tests__/nav-drawer.test.tsx` — ítem logout en drawer: icono/label/target/sin estado activo/fuera del nav; clic → `signOutAction` + cierre de drawer.
- `src/features/shell/presentation/__tests__/user-menu.test.tsx` — logout con `min-h-11`, sin `aria-current`, ícono + etiqueta, cierra el menú e invoca `signOutAction`.
- `src/features/shell/presentation/__tests__/app-shell.test.tsx` — composición: no hay `NavBar`; sidebar y drawer son la única navegación con destinos idénticos a `nav-items.ts`.
- `src/features/auth/presentation/__tests__/logout-button.test.tsx` — sin cambios (la prop `onClose` es opcional).

**No se crea `docs/features/011-ajustes-shell-admin.md` como plan separado:** este archivo *es* el plan de `US-029`.

## Pruebas de verificación

Ejecutar tras los cambios:
- `npm run test` — suite completa sin omisiones.
- `npm run lint` — sin errores.
- `npm run typecheck` — sin errores.
- `npm run build` — compilado correctamente.

## Limitaciones declaradas

- No se ejecutó inspección visual real en 320/768/1440 px ni en el contenedor Docker (sin daemon/socket accesible en este entorno); los contratos se cubren con pruebas de composición, clases y accesibilidad.
- No se declara la historia aprobada: corresponde al revisor.
- No se hizo `git commit`.
