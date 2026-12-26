# F-20 — Carruseles sin indicadores, solo flechas y autoplay cada 30 s

- **Estado:** **`US-056` implementada el 2026-12-26, pendiente de revisión (`T-232`…`T-234` completadas).** Compuertas en verde; historia no aprobada (corresponde al revisor).
- **Numeración comprobada:** último `US` usado `US-055` (`docs/features/019-panel-sin-datos-demo.md`); última tarea usada `T-231` (`US-055`). `US-056` usa `T-232`…`T-234`. Última decisión usada `D-111`; se registra `D-112`. Último archivo de feature `019`; este es `020`. Supuestos nuevos: `Q-026`.
- **Objetivo:** responder a la petición del usuario: «en los carruseles los puntos esos son muy grandes, mejor elimínalos, solo deja las flechas y que se mueva solo cada 30 s con todos los carruseles». Todos los carruseles de la app comparten `src/components/ui/image-carousel.tsx` (hero, eventos, prédicas; sitio global y por sede), así que un solo cambio los cubre todos.
- **Alcance:** únicamente `src/components/ui/image-carousel.tsx`, sus tests, el test de QA que menciona indicadores, este documento y `memory.md`. **Sin cambios en páginas, `src/features/site/**`, `layout`, `globals.css`, dependencias, schema ni permisos.** `F-LEGAL` permanece último y no bloquea.

## Diagnóstico (solo lectura, 2026-12-26)

- `src/components/ui/image-carousel.tsx` define `AUTO_PLAY_INTERVAL_MS = 5000`.
- Con varias imágenes, el componente renderiza una barra inferior con:
  - posición textual visible `${currentIndex + 1} de ${imagesCount}`;
  - **indicadores (puntos)** por cada imagen: `<button aria-label="Ir a la diapositiva N" className="min-h-11 min-w-11 … rounded-full border border-line bg-surface-2 …">` (botones de 44 px, visualmente grandes);
  - control **Pausar/Reanudar** (`Pausar carrusel` / `Reproducir carrusel`) solo cuando `eligibleForAutoplay` (`imagesCount > 1 && !reduceMotion`).
- También conserva: flechas `Diapositiva anterior` / `Siguiente diapositiva` (`IconButton`), teclado `ArrowLeft`/`ArrowRight` con el foco dentro de la región, pausa por hover (`mouseEnter`/`mouseLeave`) y por foco (`focus`/`blur`), `useReducedMotion()` (sin autoplay ni transición cuando está activo), `AnimatePresence` direccional con solo `transform`/`opacity`, región `aria-roledescription="carrusel"` con `aria-label`, y un `role="status" aria-live="polite"` con `Diapositiva X de N` que solo se actualiza en cambios manuales (`manualChangeRef`).
- Consumidores verificados (todos usan el componente compartido, sin copias propias): `src/features/site/presentation/hero.tsx`, `src/app/(public)/web/[sede]/eventos/page.tsx`, `src/app/(public)/web/eventos/page.tsx`, `src/app/(public)/web/[sede]/predicas/page.tsx` y `src/app/(public)/web/predicas/page.tsx` (y equivalentes globales), además de `SiteImageFrame` (estático, no carrusel).
- Tests que mencionan indicadores/intervalo (deben actualizarse honestamente, sin debilitar aserciones ajenas):
  - `src/components/ui/__tests__/image-carousel.test.tsx`: prueba «salta a la diapositiva indicada por cada indicador», aserciones de `Ir a la diapositiva N`, y `advanceTimersByTime(5000)` en autoplay, pausa hover/foco y Pausar/Reanudar.
  - `src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx`: prueba «permite navegar manualmente con botones, indicadores y teclado» (usa `Ir a la diapositiva 3`), `advanceTimersByTime(15000)` y posición visible `1 de 3`.
  - `src/components/ui/__tests__/image-carousel-direction.test.tsx`: usa clics en `Ir a la diapositiva 3` y `Ir a la diapositiva 1` para comprobar `custom`/dirección.
  - `src/test/redesign/qa-matrix.test.tsx`: «Carrusel: teclado solo con foco dentro, botones e indicadores funcionan» (clic en `Ir a la diapositiva 1`) y «Carrusel: indicadores min-h-11 min-w-11 y botones de navegación focables» (exige 3 `Ir a la diapositiva`).
- `src/components/ui/icon-button.tsx` (no se toca) ya garantiza objetivos de 44 px y nombre accesible para las flechas.

## Decisiones de diseño (`D-112`)

1. **Eliminar por completo los indicadores (puntos).** Se borra el bloque que itera `images.map(...)` con los botones `Ir a la diapositiva N` (y su `aria-current`). No se sustituyen por puntos más pequeños ni por otro control visual: la única navegación visual son las flechas anterior/siguiente.
2. **Autoplay cada 30 s en todos los carruseles.** `AUTO_PLAY_INTERVAL_MS = 30000` como única constante del componente compartido; al ser un solo componente, hero, eventos y prédicas (globales y por sede) cambian juntos. El temporizador se reinicia al cambiar de diapositiva (manual o automático) porque el efecto depende de `currentIndex`, como hoy.
3. **Conservar la posición textual mínima y el anuncio accesible.** Se mantiene la barra inferior discreta con `${currentIndex + 1} de ${imagesCount}` (texto pequeño `text-body-sm text-ink-2`, no interactivo, no un punto) y el `role="status" aria-live="polite"` con `Diapositiva X de N` solo para cambios manuales. Motivo: da orientación visual y contexto a lectores de pantalla sin añadir controles ni ruido visual; además las pruebas existentes de posición siguen teniendo sentido.
4. **SUPUESTO `Q-026` — se conserva Pausar/Reanudar y la pausa al hover/foco.** Aunque el usuario pidió «solo flechas», el contenido con movimiento automático necesita un mecanismo de pausa (WCAG 2.2.2); se conserva el botón `Pausar carrusel`/`Reproducir carrusel` (ícono `Pause`/`Play` de `lucide-react`, pequeño y discreto en la misma barra inferior) y la pausa al pasar el ratón o enfocar el carrusel. Si el usuario lo pide después, se podrá retirar en otra historia. Con `prefers-reduced-motion`/`useReducedMotion()` no hay autoplay ni botón Pausar/Reanudar, como hoy.
5. **No se toca nada más:** se conservan `ArrowLeft`/`ArrowRight` con foco dentro, `aria-roledescription="carrusel"`, `aria-label`, la pausa hover/foco, las transiciones direccionales `AnimatePresence` con solo `opacity`/`x` (transform), el placeholder sin imágenes (`Sin imágenes todavía`, sin controles), el caso de una sola imagen (estática, sin controles), los colores grafito `D-059`, los tamaños/objetivos de flechas y la ausencia de dependencias nuevas.

## Plan técnico breve

- **Módulo único:** `src/components/ui/image-carousel.tsx` (cliente). Cambios acotados: constante a `30000`; eliminar el bloque de indicadores; conservar flechas, posición, Pausar/Reanudar y `announcement`. Actualizar el comentario JSDoc del componente (ya no menciona «indicadores»).
- **Sin cambios de arquitectura ni datos:** componente de presentación puro sobre props `{ images, label, className }`; no toca Prisma, acciones, rutas ni estilos globales.
- **Patrón de tests:** temporizadores falsos (`vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })`) con `advanceTimersByTime(29999)` (sin cambio) y `advanceTimersByTime(30000)` (avanza exactamente una diapositiva); misma técnica ya usada con `5000`.

---

## `US-056` — Carruseles sin puntos, con flechas y autoplay cada 30 s

> **Como** visitante del sitio público de OpenChurch, **quiero** que los carruseles se muevan solos cada 30 segundos y se naveguen solo con flechas, sin puntos grandes, **para** ver las imágenes con calma y sin controles que estorben.

- **Estado:** `[x]` Implementada el 2026-12-26, pendiente de revisión (`T-232`…`T-234`).
- **Usabilidad al terminar:**
  - Al abrir `/web`, `/web/eventos`, `/web/predicas` o cualquier página de sede (`/web/[sede]`, `/web/[sede]/eventos`, `/web/[sede]/predicas`), los carruseles de hero, eventos y prédicas muestran **solo flechas** anterior/siguiente (más el botón discreto Pausar/Reanudar y el texto pequeño «1 de 3»), sin puntos indicadores.
  - Con varias imágenes y sin `prefers-reduced-motion`, el carrusel avanza solo cada **30 s**; al pasar el ratón o enfocar un control se pausa; Pausar/Reanudar detiene y reanuda; las flechas y las teclas `←`/`→` cambian de diapositiva al instante y reinician el temporizador.
  - Con `prefers-reduced-motion` activo no hay autoplay, no aparece Pausar/Reanudar y solo se navega con flechas/teclado.
  - No cambian rutas, datos, permisos ni el resto de la interfaz.

### Criterios de aceptación

1. **Sin indicadores (puntos) en ningún carrusel**
   - **Dado** el componente `ImageCarousel` con 3 imágenes, **cuando** se renderiza, **entonces** no existe ningún botón con nombre accesible que coincida con `/Ir a la diapositiva/`, no hay botones con `aria-current` dentro de la región y no se pinta ningún contenedor de puntos; `screen.queryAllByRole('button', { name: /Ir a la diapositiva/ })` devuelve `[]`.
   - **Dado** cualquiera de las páginas que usan `ImageCarousel` (hero global/sede, eventos global/sede, prédicas global/sede), **cuando** se renderiza con varias imágenes, **entonces** no aparece ningún indicador de diapositiva; solo hay flechas `Diapositiva anterior`/`Siguiente diapositiva` y el control `Pausar carrusel`/`Reproducir carrusel`. No se modifica ninguna página porque todas comparten el componente.
2. **Flechas como única navegación visual**
   - **Dado** un carrusel con 3 imágenes, **cuando** se pulsa `Siguiente diapositiva` o `Diapositiva anterior`, **entonces** avanza/retrocede y envuelve (1→2→3→1 y 1→3) como hoy, con las mismas clases/objetivo ≥44 px de `IconButton` y `aria-label` correctos.
3. **Autoplay cada 30 s**
   - **Dado** un carrusel con 3 imágenes, temporizadores falsos y sin reduced motion, **cuando** avanzan 29 999 ms, **entonces** sigue en la diapositiva 1 y la posición visible dice `1 de 3`; **cuando** se completa el intervalo (30 000 ms), **entonces** pasa a la diapositiva 2 (y a los 60 000 ms a la 3), conservando la transición direccional `next`.
   - **Dado** que se navega manualmente con flecha o teclado, **cuando** se cambia de diapositiva, **entonces** el temporizador se reinicia (no avanza antes de 30 000 ms desde el cambio manual).
   - **Dado** el código de `src/components/ui/image-carousel.tsx`, **cuando** se revisa, **entonces** `AUTO_PLAY_INTERVAL_MS` vale `30000` y es la única constante de intervalo; ningún consumidor define su propio intervalo.
4. **Pausa, hover/foco y reduced motion (`Q-026`)**
   - **Dado** el botón `Pausar carrusel`, **cuando** se pulsa, **entonces** el autoplay se detiene (no avanza tras 30 000/60 000 ms), el botón pasa a `Reproducir carrusel` y, al pulsarlo de nuevo, se reanuda contando 30 000 ms desde ese momento.
   - **Dado** el ratón sobre la región o el foco dentro de la región (p. ej. en una flecha), **cuando** transcurren 30 000/60 000 ms, **entonces** no avanza; al salir (`mouseLeave`/`focusOut`) se reanuda y avanza tras 30 000 ms.
   - **Dado** `useReducedMotion()` verdadero, **cuando** se renderiza con varias imágenes, **entonces** no hay temporizador activo (no avanza tras 15 000/60 000 ms), no existen botones `Pausar carrusel`/`Reproducir carrusel`, las flechas siguen funcionando sin `transform` en la diapositiva activa y la transición es instantánea.
5. **Accesibilidad y transiciones conservadas**
   - **Dado** un carrusel con varias imágenes, **cuando** se inspecciona, **entonces** conserva `aria-roledescription="carrusel"`, `aria-label`, la región `role="region"`, la posición visible `X de N` (`text-body-sm`, no interactiva), el anuncio `role="status" aria-live="polite"` con `Diapositiva X de N` que solo cambia en navegación manual (no en autoplay) y la navegación `ArrowLeft`/`ArrowRight` solo con el foco dentro.
   - **Dado** `image-carousel-direction.test.tsx`, **cuando** se ejecuta, **entonces** sigue comprobando que `enter`/`exit` usan la dirección (`x` ±20) y solo animan `opacity`/`x`/`transition`; las pruebas que antes usaban indicadores se convierten a flechas (mismo número de casos, sin debilitar aserciones).
   - **Dado** 0 imágenes y 1 imagen, **cuando** se renderiza, **entonces** se mantienen el placeholder `Sin imágenes todavía` sin controles y la imagen estática sin flechas/posición, respectivamente.
6. **Pruebas reales, sin manipulación y actualizadas al nuevo contrato**
   - **Dado** `src/components/ui/__tests__/image-carousel.test.tsx`, **cuando** se actualiza, **entonces**: se elimina el caso de salto por indicadores y se añade/ajusta un caso explícito de **ausencia** de indicadores; se sustituyen todos los `advanceTimersByTime(5000)` por `29999`/`30000` (y `60000`/`120000` en pausas); se añade la prueba de reinicio del temporizador tras cambio manual; se conservan las pruebas de flechas/envoltura, posición, anuncios solo manuales, teclado con foco dentro, hover/foco, Pausar/Reanudar y 0/1 imagen.
   - **Dado** `src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx`, **cuando** se actualiza, **entonces** se sustituye el clic en `Ir a la diapositiva 3` por flechas/teclado y se comprueba que no hay indicadores ni Pausar/Reanudar y que no avanza ni a 15 000 ni a 60 000 ms.
   - **Dado** `src/components/ui/__tests__/image-carousel-direction.test.tsx`, **cuando** se actualiza, **entonces** la secuencia de direcciones se ejercita solo con flechas (`next`/`prev`), conservando todas las aserciones de variantes y `custom`.
   - **Dado** `src/test/redesign/qa-matrix.test.tsx`, **cuando** se actualiza, **entonces** la prueba de carrusel deja de exigir indicadores: verifica que **no** hay `Ir a la diapositiva`, que las flechas y el botón Pausar/Reanudar son focables y que las flechas mantienen el objetivo ≥44 px; el resto de pruebas ajenas del archivo quedan intactas.
7. **Calidad y alcance**
   - **Dado** el proyecto, **cuando** se ejecutan `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`, **entonces** todo queda en verde.
   - **Dado** el diff final, **entonces** solo se modifican los archivos permitidos abajo; no se tocan páginas, `src/features/site/**`, `layout`, `globals.css`, `icon-button.tsx`, `package.json`/lock ni archivos de otras historias; sin `git commit`.

### Tareas

- `[x]` **`T-232`** — Componente `ImageCarousel` sin indicadores y con autoplay de 30 s:
  - En `src/components/ui/image-carousel.tsx`: cambiar `AUTO_PLAY_INTERVAL_MS` de `5000` a `30000`.
  - Eliminar por completo el bloque de indicadores (mapa de `images` con botones `Ir a la diapositiva N`, `aria-current` y `min-h-11 min-w-11 rounded-full`) y los imports que queden sin uso; conservar `IconButton` para flechas y Pausar/Reanudar.
  - Conservar la barra inferior discreta con la posición `${currentIndex + 1} de ${imagesCount}` y el control `Pausar carrusel`/`Reproducir carrusel` solo si `eligibleForAutoplay` (`Q-026`); conservar `announcement`/`role="status"`, teclado, pausa hover/foco, `useReducedMotion()` y `slideVariants` direccionales sin cambios.
  - Actualizar el JSDoc del componente para describir «flechas, posición textual, Pausar/Reanudar y autoplay cada 30 s», sin mencionar indicadores.
- `[x]` **`T-233`** — Tests reales del nuevo contrato:
  - `src/components/ui/__tests__/image-carousel.test.tsx`: eliminar la prueba de salto por indicadores y añadir aserción explícita de ausencia de `Ir a la diapositiva*`; actualizar todos los temporizadores a 30 000 ms (`29999` no avanza, `30000` avanza; pausas con `60000`/`120000`); añadir prueba de reinicio del temporizador al navegar manualmente; conservar y ajustar (sin debilitar) flechas/envoltura, posición, anuncios solo manuales, teclado, hover/foco y Pausar/Reanudar.
  - `src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx`: quitar el uso de `Ir a la diapositiva 3` (navegación con flechas/teclado), comprobar ausencia de indicadores y de Pausar/Reanudar y que no avanza a 15 000/60 000 ms; conservar las aserciones de ausencia de `transform` y transición instantánea.
  - `src/components/ui/__tests__/image-carousel-direction.test.tsx`: reemplazar los clics en indicadores por flechas para recorrer `next` y `prev`, conservando todas las aserciones de variantes, `custom`, `AnimatePresence` y reduced motion.
  - `src/test/redesign/qa-matrix.test.tsx`: en los dos casos de carrusel, eliminar la dependencia de indicadores y verificar su ausencia, flechas/Pausar-Reanudar focables y objetivos ≥44 px; no tocar el resto de bloques del archivo.
- `[x]` **`T-234`** — Compuertas, documentación y memoria:
  - Ejecutar el test enfocado de los cuatro archivos (`npx vitest run src/components/ui/__tests__/image-carousel.test.tsx src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx src/components/ui/__tests__/image-carousel-direction.test.tsx src/test/redesign/qa-matrix.test.tsx`) y después `npm run test`, `npm run lint`, `npm run typecheck`, `npm run build`; registrar resultados reales en este documento y en `memory.md`.
  - Actualizar este documento (estado de `US-056`, entrega real) y `memory.md` (roadmap `F-20`, estado, bitácora) sin borrar historial; sin `git commit`.

### Archivos permitidos/esperados

- **Modificados (producción):**
  - `src/components/ui/image-carousel.tsx`
- **Modificados (tests de contrato afectados):**
  - `src/components/ui/__tests__/image-carousel.test.tsx`
  - `src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx`
  - `src/components/ui/__tests__/image-carousel-direction.test.tsx`
  - `src/test/redesign/qa-matrix.test.tsx`
- **Documentación:**
  - `docs/features/020-carrusel-flechas-autoplay-30s.md`
  - `memory.md`
- **Prohibido tocar:** páginas y rutas (`src/app/**`), `src/features/site/**`, `src/components/ui/icon-button.tsx`, `globals.css`, `prisma/**`, permisos/matriz, `proxy.ts`, `package.json`/`package-lock.json`, dependencias, otros tests ajenos; sin `git commit`.

### Referencias de estilo

- `docs/pantatallas/graphite_blue_design_system.md` (`D-059`): barra inferior grafito `bg-[#2A3037]/80`, texto `text-body-sm text-ink-2`, flechas `IconButton` con foco visible y objetivos ≥44 px, `tabular-nums` si aplica; sin sombras/blur nuevos.
- `D-061`: iconos `lucide-react` por nombre (`ChevronLeft`, `ChevronRight`, `Pause`, `Play`, `ImageOff`); iconos decorativos dentro de botones con nombre accesible.
- `D-063`: carruseles accesibles con teclado, transición direccional, pausa hover/foco y control Pausar/Reanudar; sin librería nueva de carrusel. Esta historia ajusta el intervalo (30 s) y retira los indicadores conservando el resto del contrato.
- `D-056`/`D-058`: solo `transform`/`opacity`, `MotionConfig reducedMotion="user"`, `useReducedMotion()`, sin `transition: all`.

### Notas de honestidad para el implementador/revisor

- **Cambio de contrato declarado:** desaparece el salto directo a una diapositiva desde indicadores; las pruebas que lo afirmaban se sustituyen por aserciones de ausencia de indicadores y de navegación por flechas/teclado, sin debilitar otras aserciones.
- La posición visible «X de N» se mantiene a propósito por orientación y accesibilidad; no es un indicador interactivo ni un punto. Si el usuario quiere retirarla también, será otra historia.
- `Q-026` deja constancia de que Pausar/Reanudar y la pausa hover/foco se conservan por WCAG 2.2.2 aunque la petición diga «solo flechas».
- `F-LEGAL — Privacidad, términos, consentimientos y publicación` sigue siendo la última funcionalidad y no bloquea esta historia.

### Entrega (2026-12-26) — `US-056` implementada, pendiente de revisión

- **Producción:** `src/components/ui/image-carousel.tsx` con `AUTO_PLAY_INTERVAL_MS = 30000`, sin bloque de indicadores ni `aria-current`; barra inferior con posición textual `X de N` y `Pausar carrusel`/`Reproducir carrusel` (solo si `eligibleForAutoplay`, `Q-026`); conserva flechas `IconButton` (44 px, envoltura), `aria-roledescription="carrusel"`, `aria-label`, anuncio `role="status"` solo en cambios manuales, teclado con foco dentro, pausa hover/foco, reduced motion (sin autoplay ni Pausar/Reanudar) y transiciones direccionales `opacity`/`x`. JSDoc actualizado. Placeholder (0 imágenes) y estática (1 imagen) sin controles intactos.
- **Tests actualizados honestamente:** `image-carousel.test.tsx` (nuevo caso de ausencia de indicadores; autoplay 29 999/30 000/60 000 ms; reinicio tras cambio manual; pausa hover/foco con 30 000/60 000 ms; Pausar/Reanudar con 120 000/29 999/30 000 ms), `image-carousel-reduced-motion.test.tsx` (sin indicadores, sin Pausar/Reanudar, no avanza a 15 000 ni 60 000 ms, navegación por flechas/teclado), `image-carousel-direction.test.tsx` (secuencia `next`/`prev` con flechas), `qa-matrix.test.tsx` (ausencia de indicadores; flechas y Pausar/Reanudar focables con `h-11 w-11` ≥44 px).
- **Comandos reales:**
  - Enfocado `npx vitest run src/components/ui/__tests__/image-carousel.test.tsx src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx src/components/ui/__tests__/image-carousel-direction.test.tsx src/test/redesign/qa-matrix.test.tsx` → **4 archivos / 37 tests en verde**.
  - Primera ejecución completa `npm run test` → **252/253 archivos, 1328/1329 tests**, con 1 fallo ajeno intermitente en `src/features/projects/presentation/__tests__/projects-components.test.tsx:248` (`expect(alert).toHaveFocus()`); ese archivo aislado pasó **12/12** y la segunda ejecución completa limpia `npm run test` quedó **253 archivos / 1329 tests en verde** (`Duration 272.53s`).
  - `npm run lint` → exit 0.
  - `npm run typecheck` → exit 0.
  - `npm run build` → exit 0 (Next 16.5.3, `ƒ Proxy (Middleware)` intacto).
- **Archivos tocados:** `src/components/ui/image-carousel.tsx`, `src/components/ui/__tests__/image-carousel.test.tsx`, `src/components/ui/__tests__/image-carousel-reduced-motion.test.tsx`, `src/components/ui/__tests__/image-carousel-direction.test.tsx`, `src/test/redesign/qa-matrix.test.tsx`, `docs/features/020-carrusel-flechas-autoplay-30s.md`, `memory.md`. Sin tocar páginas, `src/features/site/**`, `icon-button.tsx`, `globals.css`, dependencias, schema/Prisma ni `proxy.ts`; sin `git commit`.
- **Limitación:** sin navegador ni Docker en vivo no se realizó recorrido visual (320/768/1440 px, ambos temas); la verificación es por tests y build. Historia **no aprobada**: corresponde al revisor.
