# F-16 — Pantallas de error visibles, seguras y recuperables

- **Estado:** **Restaurada en `F-18`/`US-054` el 2026-12-26, pendiente de revisión.** La especificación y la entrega histórica de `US-046` (2026-12-23) siguen vigentes en `D-081` y en `docs/features/015-correccion-errores-guardado-ambito-redireccion-borrado.md` (sección «`US-046`»). Los archivos de `F-16` no existían en el árbol ni en git el 2026-12-26 y se recrearon en `US-054`; este documento se restaura para dejar constancia de la política y de la entrega real.
- **Objetivo:** que un fallo inesperado muestre una pantalla OpenChurch en español, segura y recuperable en lugar de la pantalla integrada de Next en inglés («This page couldn’t load / A server error occurred. Reload to try again. / ERROR <digest>»), conservando la zona y ofreciendo una salida clara.
- **Sin dependencias nuevas, sin migraciones y sin cambios de schema/permisos.** `F-LEGAL` permanece como última funcionalidad y no bloquea.

## Política de error

- **`readErrorDigest(error)`** (`src/components/ui/error-screen.tsx`) solo acepta un `digest` que sea cadena y cumpla `/^[A-Za-z0-9_-]{1,64}$/`. Cualquier otro valor (ausente, vacío, demasiado largo, caracteres no permitidos, no cadena o `getter` que lanza) se descarta sin romper la pantalla.
- **Nunca se muestran** `message`, `stack`, SQL, conexiones, `FormData`, tokens, credenciales ni propiedades arbitrarias del valor lanzado. Tampoco se afirma si una operación de guardado se completó o se deshizo.
- **Tolerancia:** `ErrorScreen` y `readErrorDigest` aceptan valores no-`Error` (cadenas, números, `null`, `undefined`, objetos, funciones o `getters` que lanzan) sin lanzar.
- **Copy:** español cálido y prudente; el icono `CircleAlert` (Lucide) es decorativo (`aria-hidden="true"`) y no sustituye el texto.
- **Accesibilidad y presentación:** `role="alert"` con `aria-labelledby` al `<h1>` (enfocado programáticamente al montar) y `aria-describedby` a la descripción; `Card`/`Button` reutilizados; acciones «Reintentar» y salida con target ≥44 px (`min-h-11`); layout responsive desde 320 px (`flex-col` → `sm:flex-row`, `min-w-0`, `break-words`, `break-all` en el digest); `motion-reduce:transition-none`; estilo `D-059` gris oscuro + azul, dark-first, contraste ≥4.5:1, sin sombras pesadas ni `backdrop-blur`.
- **Navegación:** la salida usa `<a>` nativo (no `next/link`), para funcionar también en `global-error.tsx` sin `AppRouterContext`.
- **Recuperación:** las fronteras usan `retry()` (no `reset`), sin toaster y sin capturar `notFound()`/`redirect()`.

## Fronteras de error

| Archivo | Ámbito | Layout / documento | Salida | Particularidades |
|---|---|---|---|---|
| `src/app/error.tsx` | raíz | conserva el root layout; añade `<main>` propio | `/web` («Ir al sitio público») | cliente; usa `retry()`; no usa toaster ni navegación propia |
| `src/app/(admin)/admin/error.tsx` | `/admin/*` | conserva `AppShell` del layout admin (no lo duplica) | `/admin/panel` («Volver al panel») | nota prudente «Si estabas guardando, comprueba el registro antes de volver a enviarlo.» sin afirmar si se guardó o deshizo |
| `src/app/(public)/web/error.tsx` | `/web/*` | conserva el layout público (nav bar, `<main>` y footer) | `/web` («Volver al inicio») | no duplica `<main>` ni el layout |
| `src/app/global-error.tsx` | fallo del root layout | documento autónomo: `<html lang="es" data-theme="dark" suppressHydrationWarning>`, `<head>` con `<title>` propio y `<style>` crítico, `<body>` propio | `/web` («Ir al sitio público», `<a>` nativo) | importa `./globals.css` sin modificarlo; reutiliza `THEME_SCRIPT`; sin `MotionProvider`, `ToastProvider`, `next/font`, `next/link`, layouts ni Prisma |

`<style>` crítico de `global-error.tsx`: tokens `D-059` para oscuro y claro, fondo/texto base, `min-height: 44px` en enlaces y botones, foco visible y `prefers-reduced-motion: reduce`.

## Archivos

- `src/components/ui/error-screen.tsx` (cliente) — `ErrorScreen` y `readErrorDigest`.
- `src/app/error.tsx` — frontera raíz.
- `src/app/(admin)/admin/error.tsx` — frontera admin.
- `src/app/(public)/web/error.tsx` — frontera pública.
- `src/app/global-error.tsx` — frontera global autónoma.
- Tests: `src/components/ui/__tests__/error-screen.test.tsx`, `src/app/error.test.tsx`, `src/app/(admin)/admin/error.test.tsx`, `src/app/(public)/web/error.test.tsx`, `src/app/global-error.test.tsx`.
- No se modifican `shell/**`, `site/**`, `not-found.tsx`, toaster, `globals.css`, `Button`/`Card`, `theme-script`, Prisma, configuración ni dependencias.

## Entrega `US-054` (2026-12-26) — restauración real

- **Antecedente:** el diagnóstico de `F-18` (2026-12-26) verificó que los archivos de `F-16`/`US-046` y este documento no existían en el árbol ni en el historial de git (0 commits), y que el build servía el `global-error` integrado de Next en inglés. Se restauran según `D-081` y `docs/015-*` (sección `US-046`).
- **`T-223` · `ErrorScreen`:** componente cliente con `role="alert"`, `aria-labelledby`/`aria-describedby`, foco programático al `<h1>` (`tabIndex={-1}`) al montar, icono Lucide `CircleAlert` decorativo, `Card`/`Button` reutilizados, acciones «Reintentar» (llama a `onRetry` sin argumentos) y salida con `<a>` nativo; targets `min-h-11`, responsive desde 320 px y `motion-reduce:transition-none`. `readErrorDigest(error)` lee `digest` con `try/catch` sobre objetos/funciones y solo devuelve cadenas que cumplen `/^[A-Za-z0-9_-]{1,64}$/`; nunca muestra `message`, stack, SQL, `FormData`, tokens ni credenciales. No importa el router ni proveedores.
- **`T-224` · Fronteras:** `src/app/error.tsx` (root, `<main>` propio, salida `/web`), `src/app/(admin)/admin/error.tsx` (conserva el `AppShell` del layout, salida `/admin/panel`, nota de guardado prudente), `src/app/(public)/web/error.tsx` (conserva el layout público, salida `/web`) y `src/app/global-error.tsx` autónomo (`<html lang="es" data-theme="dark" suppressHydrationWarning>`, `<head>` con `<title>Error · OpenChurch</title>`, `THEME_SCRIPT`, `<style>` crítico `D-059` oscuro/claro con foco, 44 px y reduced motion, `<body>` propio, `./globals.css` importado, `<a>` nativo; sin `MotionProvider`/`ToastProvider`/`next/font`/`next/link`/Prisma). Todas usan `retry()`, no `reset`, sin toaster ni captura de `notFound()`/`redirect()`.
- **`T-225` · Tests reales (5 archivos):**
  - `error-screen.test.tsx`: digest válido/inválido/ausente/no cadena, no-`Error`, `getter` que lanza y `Proxy` que lanza, ausencia de `message`/stack/SQL/`FormData`/tokens/credenciales, foco al `<h1>`, `role="alert"`/`aria-labelledby`, icono decorativo, copy por defecto y nota, `Card`/`Button`, targets de 44 px, responsive y `motion-reduce:transition-none`, y clic en «Reintentar».
  - `src/app/error.test.tsx`, `(admin)/admin/error.test.tsx`, `(public)/web/error.test.tsx` y `global-error.test.tsx`: copy y salida por zona, digest saneado y ausencia de secretos, `role="alert"`, `retry()` sin argumentos, `<a>` nativo, foco/layout sin duplicar `<main>`/`AppShell`, sin toaster (se renderiza sin `ToastProvider`), sin llamar a `notFound()`/`redirect()` y guardia de fuente contra `reset`, `next/navigation` y proveedores prohibidos. `global-error.test.tsx` además inspecciona el documento autónomo con `renderToStaticMarkup` (`<html lang="es" data-theme="dark">`, `<head>`, `<title>`, `THEME_SCRIPT`, tokens oscuro/claro, 44 px, foco y reduced motion) y prueba el clic de «Reintentar» y el enlace nativo.
- **`T-226` · Compuertas y build reales:**
  - Enfocado: `npx vitest run src/components/ui/__tests__/error-screen.test.tsx src/app/error.test.tsx src/app/global-error.test.tsx "src/app/(admin)/admin/error.test.tsx" "src/app/(public)/web/error.test.tsx"` → **5 archivos / 39 tests en verde**.
  - `npm run test` → **251 archivos / 1298 tests en verde**.
  - `npm run lint` → exit 0.
  - `npm run typecheck` → exit 0.
  - `npm run build` → exit 0 (Next 16.5.3, `✓ Compiled successfully`, rutas `ƒ` y `ƒ Proxy (Middleware)` intactas).
  - Reconocimiento en `.next`: los manifiestos cliente de páginas referencian `src/app/error.tsx` (46), `src/app/(admin)/admin/error.tsx` (21) y `src/app/(public)/web/error.tsx` (20); existen chunks de servidor `src_app_error_tsx_*`, `src_app_(admin)_admin_error_tsx_*`, `src_app_(public)_web_error_tsx_*`; se emite la ruta `_global-error` (`.next/server/app/_global-error.*`) y los chunks `src_app_global-error_tsx_*` y estáticos contienen la copy, `Error · OpenChurch`, `openchurch-theme`, `--color-background: #1F2429`, `--color-background: #EEF2F6`, `min-height: 44px` y `prefers-reduced-motion: reduce`; las utilidades de `ErrorScreen` están en el CSS de Tailwind (`.next/static/chunks/*.css`).
- **Limitación honesta:** sin navegador ni daemon Docker en este entorno no se provocó un fallo real en producción ni se inspeccionaron visualmente 320/768/1440 px, ambos temas o lector de pantalla; se verifica por contrato de componente/clase y por el build. Historia **no aprobada**: corresponde al revisor. `F-LEGAL` sigue al final sin bloquear.
