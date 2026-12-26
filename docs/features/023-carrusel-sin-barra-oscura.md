# F-23 — Carruseles sin barra oscura superpuesta y pausa al interactuar

- **Estado:** **`US-059` implementada el 2026-12-26, pendiente de revisión del revisor.**
- **Numeración comprobada (2026-12-26):** última historia usada `US-058` (`docs/features/022-recuperacion-migracion-fallida-docker.md`), última tarea `T-244`, última decisión `D-114`, último documento de feature `022`, último supuesto `Q-030`. Esta historia usa `US-059`, `T-245`…`T-247`, el documento `023` y la decisión `D-115`. No se añaden supuestos `Q-xxx`.
- **Objetivo:** responder a la petición del usuario: «en los carruseles hay creo que un controlador negro no debe ser visible tapa la imagen se tiene que detener al presionar quita ese controlador en todos los carruseles».
- **Alcance:** únicamente `src/components/ui/image-carousel.tsx`, sus tres tests de componente, `src/test/redesign/qa-matrix.test.tsx`, este documento y `memory.md`. **Sin cambios en páginas, `src/features/site/**`, `layout`, `icon-button.tsx`, `globals.css`, dependencias, schema, migraciones ni permisos.** `F-LEGAL` permanece último y no bloquea.

## Diagnóstico (solo lectura, 2026-12-26)

- Todos los carruseles de la app usan el componente compartido `ImageCarousel` (`src/components/ui/image-carousel.tsx`): hero (`src/features/site/presentation/hero.tsx`), eventos y prédicas globales y por sede (`src/app/(public)/web/eventos/page.tsx`, `src/app/(public)/web/[sede]/eventos/page.tsx`, `src/app/(public)/web/predicas/page.tsx`, `src/app/(public)/web/[sede]/predicas/page.tsx`). No existe ningún otro carrusel distinto ni copias propias.
- Con varias imágenes, el componente renderiza una **barra inferior oscura superpuesta a la imagen**:
  `<div className="absolute left-0 bottom-0 right-0 p-gutter-md z-10 bg-[#2A3037]/80">` con el texto visible `${currentIndex + 1} de ${imagesCount}` y el botón `Pausar carrusel`/`Reproducir carrusel` (`IconButton`). Esa barra es «el controlador negro que tapa la imagen».
- Las flechas laterales (`IconButton` con `absolute left/right top-1/2`, `bg-[#2A3037]/80`) se conservan: el usuario ya pidió en `US-056` que fueran la única navegación visual y esta petición se refiere solo a la barra inferior.
- Hoy la interacción manual **no detiene** el autoplay: `goNext`/`goPrev` solo reinician el temporizador de 30 s; `mouseEnter`/`focusIn` pausan mientras dura el hover/foco y `mouseLeave`/`focusOut` lo reanudan; solo `userPaused` (botón visible) detiene de forma persistente.
- Tests que dependen de la barra, el texto visible o el botón visible y deben actualizarse honestamente: `src/components/ui/__tests__/image-carousel.test.tsx`, `src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx`, `src/components/ui/__tests__/image-carousel-direction.test.tsx` (solo revisar que sus flechas sigan funcionando) y `src/test/redesign/qa-matrix.test.tsx` (prueba «Carrusel: sin indicadores, flechas y Pausar/Reanudar focables con objetivo de 44 px»).

## Decisiones de diseño (`D-115`)

1. **Eliminar la barra inferior oscura y todo control visible sobre la imagen.** Se borra el contenedor `absolute left-0 bottom-0 right-0 p-gutter-md z-10 bg-[#2A3037]/80` y su maquetación (`flex flex-col md:flex-row …`). Sobre la imagen solo quedan las flechas laterales de siempre; no hay fondo, texto ni botón visibles que cubran la imagen.
2. **Posición y Pausar/Reanudar pasan a ocultos visualmente, pero accesibles (WCAG 2.2.2).** El autoplay exige un mecanismo de pausa. Sin controles visibles sobre la imagen, se conserva:
   - el texto de posición (`${currentIndex + 1} de ${imagesCount}`) como `<p className="sr-only">` (sigue en el DOM para lectores de pantalla, sin caja ni fondo);
   - el botón `Pausar carrusel`/`Reproducir carrusel` dentro de un contenedor `sr-only` (enfocable por teclado, `h-11 w-11` de `IconButton` sin cambios), que **se hace visible solo al recibir foco de teclado** con `focus-within:not-sr-only` + posicionamiento absoluto discreto en una esquina (`focus-within:absolute focus-within:right-gutter-xs focus-within:top-gutter-xs focus-within:z-10`). Así el usuario de teclado ve dónde está el foco (WCAG 2.4.7) y en reposo no tapa nada. Si el implementador encuentra conflicto de utilidades, alternativa válida: mantener el contenedor `sr-only` y aplicar la revelación al botón (`sr-only focus:not-sr-only focus:absolute …`); en ambos casos en reposo no se pinta caja visible y el botón conserva nombre accesible y 44 px.
   - El anuncio `role="status" aria-live="polite"` (`Diapositiva X de N`, solo cambios manuales) se conserva tal cual.
3. **«Se tiene que detener al presionar»: cualquier interacción manual detiene el autoplay de forma persistente.** Se define como estado `userPaused = true` (el mismo que hoy usa el botón):
   - **Pulsar/tocar la imagen o la superficie del carrusel** (`onPointerDown` en el contenedor de diapositivas `absolute inset-0`, que cubre clic de ratón y toque táctil) → `userPaused = true`.
   - **Pulsar cualquiera de las flechas** (`goNext`/`goPrev`) → `userPaused = true`.
   - **Navegar con teclado** `ArrowLeft`/`ArrowRight` dentro del carrusel → `userPaused = true` (pasa por `goNext`/`goPrev`).
   - El botón oculto `Pausar carrusel` → `userPaused = true`; `Reproducir carrusel` → `userPaused = false` (reanuda contando 30 000 ms desde ese momento). El `onPointerDown` de pausa **no** debe dispararse al pulsar el botón Pausar/Reanudar: se coloca solo en el contenedor de diapositivas (hermano de flechas y controles), no en la `<section>` completa; o bien se ignora si el evento nace en un `button`.
   - **No se reanuda solo:** tras detenerse por interacción, `mouseLeave`/`focusOut` no reanudan; solo `Reproducir carrusel` reanuda. La pausa temporal por hover/foco (`interactionPaused`) se conserva tal cual y se combina con `userPaused` en `isPlaying = eligibleForAutoplay && !userPaused && !interactionPaused`. Si se reanuda con teclado mientras el foco sigue dentro del carrusel, el autoplay arranca cuando el foco sale de la región (la pausa por foco sigue vigente; igual que hoy).
   - **Cambio de contrato declarado frente a `US-056`:** navegar manualmente ya **no** reinicia el temporizador de 30 s; lo detiene hasta que el usuario pulse `Reproducir carrusel`. El primer ciclo automático sin interacción sigue siendo a los 30 000 ms exactos.
4. **No se toca nada más:** `AUTO_PLAY_INTERVAL_MS = 30000`, flechas laterales (`Diapositiva anterior`/`Siguiente diapositiva`, 44 px, envoltura), teclado `ArrowLeft`/`ArrowRight` solo con foco dentro, pausa hover/foco, `useReducedMotion()` (sin autoplay ni botón Pausar/Reanudar), transiciones direccionales `AnimatePresence` con solo `opacity`/`x`, placeholder sin imágenes (`Sin imágenes todavía`) y caso de una imagen estática permanecen intactos. La barra grafito/superficie del marco (`border-[#3A424B]`, `bg-[#2A3037]`, textos) no cambia.
5. **Nota de test en jsdom:** `sr-only` es una clase de Tailwind sin hoja de estilos cargada en jsdom, así que `toBeVisible()` no detecta que un elemento está oculto visualmente. Las pruebas deben comprobar el **contrato de DOM/clases** (clase `sr-only`, ausencia de la barra `bottom-0` y del contenedor con `bg-[#2A3037]/80` inferior) además de la funcionalidad.

## Plan técnico breve

- **Módulo único:** `src/components/ui/image-carousel.tsx` (cliente). Quitar el bloque de la barra inferior; mover posición y botón a un contenedor `sr-only` con revelación al foco; añadir `handlePointerDown` que pausa (`setUserPaused(true)`) y que se activa en `goNext`/`goPrev`; actualizar el JSDoc (ya no hay barra visible; cualquier interacción detiene el autoplay; Pausar/Reanudar oculto accesible al foco).
- **Sin cambios de arquitectura ni datos:** componente de presentación puro sobre props `{ images, label, className }`; no toca Prisma, acciones, rutas ni estilos globales.
- **Patrón de tests:** temporizadores falsos existentes (`vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })`), `fireEvent.pointerDown` sobre la diapositiva/imagen y `advanceTimersByTime(60000)` para demostrar que no avanza; botón vía `getByRole('button', { name: 'Pausar carrusel' | 'Reproducir carrusel' })`; comprobaciones de ausencia con `querySelector` sobre la región (`.bottom-0`, contenedor inferior `bg-[#2A3037]/80`) y de ocultación por clase `sr-only`.

---

## `US-059` — Carruseles sin barra oscura sobre la imagen y autoplay que se detiene al interactuar

> **Como** visitante del sitio público de OpenChurch, **quiero** que los carruseles no muestren una barra oscura encima de la imagen y que el movimiento automático se detenga cuando pulso o interactúo con el carrusel, **para** ver las imágenes despejadas y con control sobre cuándo cambian.

- **Estado:** `[x]` Implementada el 2026-12-26, pendiente de revisión (`T-245`…`T-247`; sin declarar aprobación propia).
- **Usabilidad al terminar:**
  - En `/web`, `/web/eventos`, `/web/predicas` y sus equivalentes de sede (`/web/[sede]`, `/web/[sede]/eventos`, `/web/[sede]/predicas`), los carruseles de hero, eventos y prédicas muestran solo la imagen con sus flechas laterales; desaparece la barra inferior oscura con «1 de 3» y el botón Pausar.
  - El carrusel sigue avanzando solo cada 30 s si nadie interactúa.
  - Al pulsar/tocar la imagen, pulsar una flecha o usar `←`/`→`, el autoplay se detiene y ya no vuelve a avanzar solo (ni al salir el ratón ni al quitar el foco); solo se reanuda si un usuario de teclado enfoca el control oculto y pulsa `Reproducir carrusel`.
  - Con `prefers-reduced-motion` no hay autoplay ni control Pausar/Reanudar, y las flechas/teclado siguen funcionando.
  - No cambian rutas, datos, permisos ni el resto de la interfaz.

### Criterios de aceptación

1. **Sin barra oscura ni controles visibles sobre la imagen**
   - **Dado** `ImageCarousel` con 3 imágenes, **cuando** se renderiza, **entonces** dentro de la región no existe ningún elemento con las clases de la barra inferior (`absolute left-0 bottom-0 right-0` / `p-gutter-md z-10 bg-[#2A3037]/80`); `carousel().querySelector('.bottom-0')` es `null` y no hay ningún contenedor con `bg-[#2A3037]/80` más allá de las dos flechas laterales.
   - **Dado** el mismo carrusel, **cuando** se inspecciona el texto `1 de 3`, **entonces** existe en el DOM con clase `sr-only` (sin caja, sin fondo ni padding visible) y el botón `Pausar carrusel` vive dentro de un contenedor `sr-only` (revelado solo con foco de teclado), sin barra ni fondo permanente.
   - **Dado** cualquier consumidor (hero, eventos, prédicas; global y sede), **cuando** se renderiza con varias imágenes, **entonces** no aparece la barra porque todos comparten `ImageCarousel`; no se modifica ninguna página.
2. **Flechas visibles y resto del contrato intacto**
   - **Dado** un carrusel con 3 imágenes, **cuando** se renderiza, **entonces** `Diapositiva anterior` y `Siguiente diapositiva` siguen siendo botones visibles (`absolute left/right top-1/2`, `h-11 w-11`, `bg-[#2A3037]/80`), con `aria-label` y envoltura 1→2→3→1 / 1→3 como hoy.
   - **Dado** el componente, **cuando** se revisa, **entonces** `AUTO_PLAY_INTERVAL_MS` sigue siendo `30000` y no cambian `aria-roledescription="carrusel"`, `aria-label`, el anuncio `role="status"` (`Diapositiva X de N`, solo cambios manuales), `ArrowLeft`/`ArrowRight` con foco dentro, hover/foco temporal, reduced motion ni las variantes direccionales `opacity`/`x`.
   - **Dado** 0 imágenes y 1 imagen, **cuando** se renderiza, **entonces** se mantienen el placeholder `Sin imágenes todavía` sin controles y la imagen estática sin flechas, posición ni botón.
3. **El autoplay se detiene al presionar/interactuar (comportamiento definido)**
   - **Dado** un carrusel con 3 imágenes, temporizadores falsos y sin reduced motion, **cuando** se dispara `pointerDown` sobre la diapositiva/imagen activa, **entonces** el autoplay se detiene: tras `advanceTimersByTime(60000)` (y `120000`) sigue en la diapositiva 1, el botón accesible pasa a `Reproducir carrusel` y no vuelve a arrancar al salir el ratón (`mouseLeave`) ni al salir el foco (`focusOut`).
   - **Dado** el mismo carrusel, **cuando** se pulsa `Siguiente diapositiva`, `Diapositiva anterior` o se navega con `ArrowLeft`/`ArrowRight`, **entonces** cambia de diapositiva como siempre **y** el autoplay queda detenido (`userPaused`): tras 30 000/60 000 ms no avanza más. (Sustituye al antiguo «reinicia el temporizador tras cambio manual».)
   - **Dado** el carrusel detenido por interacción, **cuando** se pulsa el botón accesible `Reproducir carrusel` (clic sin foco), **entonces** el autoplay se reanuda contando 30 000 ms desde ese momento (`29999` sin cambio y `30000` avanza).
   - **Dado** que el botón `Pausar carrusel`/`Reproducir carrusel` se pulsa con puntero, **cuando** el evento `pointerDown` nace en ese botón, **entonces** no cuenta como «pulsar el carrusel» y no se pausa/despausa de forma contradictoria (el botón aplica su propia acción).
   - **Dado** que no hay interacción, **cuando** transcurren `29999` ms, **entonces** sigue en la 1; a los `30000` ms avanza a la 2 y a los `60000` ms a la 3, como hoy.
   - **Dado** hover sobre la región o foco dentro, **cuando** no se ha pulsado nada, **entonces** la pausa temporal se comporta como hoy (se reanuda al salir); si además hubo interacción manual, sigue detenido.
4. **Accesibilidad del control oculto y reduced motion**
   - **Dado** un carrusel con varias imágenes sin reduced motion, **cuando** se enfoca por teclado el control oculto, **entonces** el botón `Pausar carrusel`/`Reproducir carrusel` es enfocable (`tabIndex >= 0`), conserva `h-11 w-11` (44 px) y nombre accesible, y se hace visible mientras tiene foco sin tapar la imagen en reposo; el anuncio `role="status" aria-live="polite"` sigue presente.
   - **Dado** `useReducedMotion()` verdadero, **cuando** se renderiza con varias imágenes, **entonces** no hay autoplay (no avanza ni a 15 000 ni a 60 000 ms), no existen botones `Pausar carrusel`/`Reproducir carrusel`, la posición sigue en el DOM con clase `sr-only`, las flechas funcionan sin `transform` y la transición es instantánea.
5. **Pruebas reales, sin manipulación y actualizadas al nuevo contrato**
   - **Dado** `src/components/ui/__tests__/image-carousel.test.tsx`, **cuando** se actualiza, **entonces**: el helper de posición deja de exigir `toBeVisible()` y comprueba el texto en un elemento `sr-only`; se añade una prueba explícita de **ausencia de la barra inferior oscura**; se añaden pruebas de pausa al `pointerDown` sobre la diapositiva/imagen (no avanza a 60 000/120 000 ms, no reanuda con `mouseLeave`/`focusOut`), de pausa al pulsar flecha/teclado (sustituye a «reinicia el temporizador tras cambio manual»), de reanudación con el botón accesible `Reproducir carrusel` (`29999`/`30000`) y de que `pointerDown` sobre el botón de pausa no interfiere; se conservan y ajustan (sin debilitar) flechas/envoltura, autoplay 29 999/30 000/60 000, hover/foco, anuncios solo manuales, teclado, región con nombre y 0/1 imagen.
   - **Dado** `src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx`, **cuando** se actualiza, **entonces** la posición se verifica como `sr-only` (no visible con caja) y se conserva que no hay autoplay (15 000/60 000 ms), no hay Pausar/Reanudar, la navegación por flechas/teclado funciona y no hay `transform` en la diapositiva activa.
   - **Dado** `src/components/ui/__tests__/image-carousel-direction.test.tsx`, **cuando** se actualiza, **entonces** la secuencia `next`/`prev` con flechas, las variantes `enter`/`exit`/`center`, `custom`, `AnimatePresence` y reduced motion siguen comprobándose sin debilitar aserciones (ajustar solo si alguna aserción dependía del texto visible o de la barra).
   - **Dado** `src/test/redesign/qa-matrix.test.tsx`, **cuando** se actualiza, **entonces** la prueba de carrusel verifica: ausencia de indicadores `Ir a la diapositiva`, **ausencia de la barra inferior oscura** (sin `.bottom-0`/contenedor inferior `bg-[#2A3037]/80`), botón `Pausar carrusel` enfocable y con `h-11 w-11` dentro de contenedor `sr-only`, flechas focables con `h-11 w-11`; el resto de bloques del archivo queda intacto.
6. **Calidad y alcance**
   - **Dado** el proyecto, **cuando** se ejecutan los tests enfocados de los cuatro archivos, `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`, **entonces** todo queda en verde y los resultados reales se registran en este documento y en `memory.md`.
   - **Dado** el diff final, **entonces** solo se modifican los archivos permitidos; no se tocan páginas, `src/features/site/**`, `layout`, `icon-button.tsx`, `globals.css`, `prisma/**`, permisos, `proxy.ts`, `package.json`/lock ni tests ajenos; sin `git commit`.

### Tareas

- `[x]` **`T-245`** — `src/components/ui/image-carousel.tsx` sin barra oscura y con pausa al interactuar:
  - Eliminar el contenedor `absolute left-0 bottom-0 right-0 p-gutter-md z-10 bg-[#2A3037]/80` y su maquetación interna.
  - Mover la posición `${currentIndex + 1} de ${imagesCount}` a `<p className="sr-only">` y el botón `Pausar carrusel`/`Reproducir carrusel` a un contenedor `sr-only` con revelación al foco de teclado (`focus-within:not-sr-only focus-within:absolute …` o equivalente válido); conservar `IconButton`, `Pause`/`Play`, `h-11 w-11` y nombre accesible. El botón se renderiza solo si `eligibleForAutoplay`.
  - Añadir `handlePointerDown` en el contenedor de diapositivas (`absolute inset-0`) que hace `setUserPaused(true)` sin dispararse al pulsar el botón de pausa/reanudar; hacer que `goNext`, `goPrev` y por tanto las flechas y `ArrowLeft`/`ArrowRight` hagan `setUserPaused(true)`.
  - Mantener `isPlaying = eligibleForAutoplay && !userPaused && !interactionPaused`, el temporizador de `30000` ms, la pausa hover/foco, el anuncio `role="status"` y el resto de contrato; actualizar el JSDoc.
- `[x]` **`T-246`** — Tests reales y honestos del nuevo contrato:
  - Actualizar `image-carousel.test.tsx`, `image-carousel-reduced-motion.test.tsx`, `image-carousel-direction.test.tsx` y `qa-matrix.test.tsx` según el criterio 5, sin eliminar ni relajar aserciones ajenas a la barra/visibilidad del texto y del botón, ni manipular tests para salir en verde.
- `[x]` **`T-247`** — Compuertas, documentación y memoria:
  - Ejecutar `npx vitest run src/components/ui/__tests__/image-carousel.test.tsx src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx src/components/ui/__tests__/image-carousel-direction.test.tsx src/test/redesign/qa-matrix.test.tsx`, luego `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`; registrar resultados reales en este documento y en `memory.md`.
  - Actualizar este documento (estado de `US-059` y entrega real) y `memory.md` (roadmap `F-23`, estado, bitácora) sin borrar historial; sin `git commit`.

### Archivos permitidos/esperados

- **Modificados (producción):**
  - `src/components/ui/image-carousel.tsx`
- **Modificados (tests de contrato afectados):**
  - `src/components/ui/__tests__/image-carousel.test.tsx`
  - `src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx`
  - `src/components/ui/__tests__/image-carousel-direction.test.tsx`
  - `src/test/redesign/qa-matrix.test.tsx`
- **Documentación:**
  - `docs/features/023-carrusel-sin-barra-oscura.md`
  - `memory.md`
- **Prohibido tocar:** páginas y rutas (`src/app/**`), `src/features/site/**`, `src/components/ui/icon-button.tsx`, `globals.css`, `prisma/**`, permisos/matriz, `proxy.ts`, `package.json`/`package-lock.json`, dependencias, Docker y otros tests ajenos; sin `git commit`.

### Entrega (2026-12-26, pendiente de revisión)

- **`T-245` aplicado** en `src/components/ui/image-carousel.tsx`:
  - Eliminada la barra inferior oscura `absolute left-0 bottom-0 right-0 p-gutter-md z-10 bg-[#2A3037]/80` y su maquetación; las dos flechas laterales (`bg-[#2A3037]/80`) son la única navegación visible sobre la imagen.
  - Posición en `<p className="sr-only">{currentIndex + 1} de {imagesCount}</p>`.
  - Botón `Pausar carrusel`/`Reproducir carrusel` (IconButton, `h-11 w-11`) dentro de `<div className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:right-gutter-xs focus-within:top-gutter-xs focus-within:z-10">`, renderizado solo si `eligibleForAutoplay`. Comprobado en el CSS compilado de Tailwind (`npm run build`) que `.focus-within\:absolute:focus-within` aparece después de `.focus-within\:not-sr-only:focus-within`, por lo que al enfocar gana `position: absolute` y el botón queda visible en la esquina superior derecha; en reposo `sr-only` lo oculta.
  - `onPointerDown` en el contenedor de diapositivas `absolute inset-0` (hermano de flechas y controles) fija `userPaused = true`; `goNext`/`goPrev` (flechas y `ArrowLeft`/`ArrowRight`) también fijan `userPaused = true`. `isPlaying = eligibleForAutoplay && !userPaused && !interactionPaused`; `mouseLeave`/`focusOut` solo sueltan la pausa temporal; solo `Reproducir carrusel` reanuda (30 000 ms desde ese momento).
  - Conservados `AUTO_PLAY_INTERVAL_MS = 30000`, teclado solo con foco dentro, hover/foco temporal, transiciones direccionales, reduced motion (sin autoplay ni botón Pausar/Reanudar), 0/1 imagen, `aria-roledescription="carrusel"`, `aria-label`, `role="status" aria-live="polite"` (solo cambios manuales) y JSDoc actualizado.
- **`T-246` aplicado** en tests, sin debilitar aserciones ajenas ni manipular tests:
  - `src/components/ui/__tests__/image-carousel.test.tsx`: `expectPosition` verifica presencia + clase `sr-only` (sin `toBeVisible()`); nuevas pruebas de ausencia de barra inferior (solo 2 elementos con `bg-[#2A3037]/80`, las flechas), posición y control en `sr-only` con botón `h-11 w-11` enfocable y revelado al foco, pausa por `pointerDown` en diapositiva sin reanudar con `mouseLeave`/`focusOut`, pausa por flecha, pausa por teclado, reanudación con `Reproducir carrusel` a 29 999/30 000 ms y `pointerDown` del botón Pausar/Reanudar sin autopausar. Conservadas y en verde las pruebas de flechas/envoltura, autoplay 29 999/30 000/60 000 ms, hover/foco temporal, anuncios solo manuales, teclado, región y 0/1 imagen.
  - `src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx`: posición verificada como `sr-only` y ausencia de `.bottom-0`; conservados sin autoplay (15 000/60 000 ms), sin Pausar/Reanudar, flechas/teclado y sin `transform`.
  - `src/components/ui/__tests__/image-carousel-direction.test.tsx`: no requirió cambios (ninguna aserción dependía de la barra ni del texto visible); sigue en verde.
  - `src/test/redesign/qa-matrix.test.tsx`: la prueba de carrusel verifica ausencia de indicadores, ausencia de `.bottom-0`, solo dos overlays `bg-[#2A3037]/80` (las flechas), botón Pausar/Reanudar enfocable con `h-11 w-11` dentro de contenedor `sr-only` con revelación al foco y flechas focables `h-11 w-11`; resto del archivo intacto.
- **Compuertas reales (`T-247`):**
  - `npx vitest run src/components/ui/__tests__/image-carousel.test.tsx src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx src/components/ui/__tests__/image-carousel-direction.test.tsx src/test/redesign/qa-matrix.test.tsx` → **4 archivos / 43 tests en verde**.
  - `npm run test` → **260 archivos / 1441 tests en verde** (`Duration 323.74s`). Honestidad: dos ejecuciones completas previas tuvieron cada una un fallo ajeno intermitente distinto (`projects-components.test.tsx` de foco y `use-server-exports.test.ts` por timeout de 5 s); ambos archivos pasaron aislados (12/12 y 5/5) y la ejecución completa final quedó íntegra en verde. Ninguno de esos archivos está en el alcance ni fue modificado.
  - `npm run lint` → exit 0.
  - `npm run typecheck` → exit 0.
  - `npm run build` → exit 0 (Next 16.5.3, `✓ Compiled successfully in 2.4s`, `Finished TypeScript in 10.3s`, rutas `ƒ` y `ƒ Proxy (Middleware)` intactas).
- **Archivos modificados en esta historia:** `src/components/ui/image-carousel.tsx`, `src/components/ui/__tests__/image-carousel.test.tsx`, `src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx`, `src/test/redesign/qa-matrix.test.tsx`, `docs/features/023-carrusel-sin-barra-oscura.md` y `memory.md` (sin `git commit`). No se tocaron páginas, `src/features/site/**`, `icon-button.tsx`, `globals.css`, Prisma/schema, permisos, `proxy.ts`, dependencias, Docker ni tests ajenos.
- **Limitación honesta:** sin navegador en ejecución no se recorrió la UI en vivo a 320/768/1440 px ni con lector de pantalla; la verificación es por tests de componente/DOM, CSS compilado de Tailwind y build. El foco visible del control oculto se apoya en utilidades `focus-within:*` verificadas en el CSS generado. Historia **no aprobada**: la aprueba el revisor; `F-LEGAL` sigue al final sin bloquear.

### Referencias de estilo

- `docs/pantatallas/graphite_blue_design_system.md` (`D-059`): marco grafito `bg-[#2A3037]`/`border-[#3A424B]`, texto claro `#F2F5F8`/`#AAB4BF`, flechas `IconButton` con foco visible y objetivos ≥44 px; sin sombras ni `backdrop-blur`. Esta historia retira la barra `bg-[#2A3037]/80` inferior.
- `D-061`: iconos `lucide-react` por nombre (`ChevronLeft`, `ChevronRight`, `Pause`, `Play`, `ImageOff`).
- `D-063`/`D-112`: carruseles accesibles con teclado, transición direccional, pausa hover/foco y control Pausar/Reanudar sin librería nueva; `US-056` dejó solo flechas y `30000` ms. Esta historia ajusta la barra inferior y la pausa por interacción.
- `D-056`/`D-058`: solo `transform`/`opacity`, `MotionConfig reducedMotion="user"`, `useReducedMotion()`, sin `transition: all`.
- `WCAG 2.2.2` (Pause, Stop, Hide): mecanismo de pausa accesible conservado mediante el botón `sr-only` enfocable y revelado al foco; `WCAG 2.4.7`: foco visible al enfocarlo.

### Notas de honestidad para el implementador/revisor

- **Cambio de contrato declarado:** desaparece la barra inferior visible y el texto `X de N` deja de ser visible (sigue en `sr-only`); `Pausar/Reanudar` deja de ser visible en reposo y se conserva accesible al foco de teclado; navegar manualmente ya no reinicia el temporizador sino que detiene el autoplay hasta `Reproducir carrusel`. Las pruebas que afirmaban lo anterior se sustituyen por aserciones del nuevo contrato, sin debilitar otras.
- En jsdom `sr-only` no aplica estilos; verificar ocultación por clase/estructura, no con `toBeVisible()`.
- `F-LEGAL — Privacidad, términos, consentimientos y publicación` sigue siendo la última funcionalidad y no bloquea esta historia.
