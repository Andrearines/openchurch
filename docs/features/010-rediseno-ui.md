# Funcionalidad F-10 — Rediseño integral UI: Azul de Adviento, editorial tipográfico

- **Estado:** Activa — `US-022` **completada (2026-12-19)**; `US-023`…`US-027` pendientes y secuenciales.
- **Objetivo:** Rediseñar toda la experiencia —instalación, acceso, shell, sitio público, panel y CRUDs— para que OpenChurch sea hermoso, moderno, funcional y fácil de usar, sin alterar las reglas de negocio ya entregadas.
- **Historia actual / siguiente:** `US-023` — Instalación y acceso editorial (`US-022` entregada).
- **Numeración:** `US-022`…`US-027`; tareas `T-079`…`T-106`, continuando `US-021`/`T-078`. `F-LEGAL` se numera al cierre (`D-057`).
- **Preguntas abiertas:** ninguna bloqueante para esta funcionalidad. `Q-019` (caducidad de invitaciones) permanece fuera de alcance y no se reabre por el rediseño.

## Visión y dirección visual

OpenChurch adopta **«Azul de Adviento, editorial tipográfico»**: una interfaz serena de azules, con Fraunces para display, DM Sans para UI/lectura, escala fluida, capas tonales, hairlines y contenido real como estructura. El sitio público prescinde de imágenes: hero y tarjetas son tipográficos. La marca sigue siendo **OpenChurch** (`D-004`).

La referencia normativa es `docs/pantatallas/advent_blue_editorial_design_system.md`. Hearth y los `code.html` anteriores quedan como histórico, no como regla vigente.

## Decisiones registradas

| ID | Decisión | Motivo / consecuencia |
|---|---|---|
| `D-052` | Rediseño integral con dirección **Azul de Adviento, editorial tipográfico**, paleta claro/oscuro aprobada y nuevas reglas de contraste, tipografía, composición y componentes. Sustituye la sección Hearth de `AGENTS.md`; Hearth pasa a histórico. `D-004` se conserva. | Libertad creativa total otorgada por el usuario el 2026-12-19. Se sincronizan `AGENTS.md`, `memory.md` y el design system. |
| `D-053` | Se autoriza la dependencia actual **`motion`**, fijada en `package.json` y lock al implementar `US-022`. No se instala `framer-motion`; tampoco `next-themes`. | Movimiento declarativo y accesible sin duplicar librerías ni incorporar un gestor de tema no autorizado. |
| `D-054` | Tema mediante `data-theme` en `<html>`, script inline anti-FOUC, variante Tailwind `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *))`, guardia `[data-theme-switching] *` y toggles en menú de usuario/header público. Sin preferencia explícita se sigue el sistema; la elección se conserva localmente. | Oscuro consistente, sin flash ni hydration mismatch, sin persistencia en BD ni dependencia adicional. |
| `D-055` | El sitio público no añade imágenes ni assets: cabecera con wordmark, hero y tarjetas 100% tipográficos. Las portadas/binarios y sus formularios admin se conservan, pero las rutas públicas rediseñadas no las necesitan. Los iconos funcionales serán SVG inline, sin librería nueva. | El contenido real —nombres, títulos, fechas, sedes y metadatos— se convierte en la estructura visual. |
| `D-056` | Sistema de movimiento con `MotionConfig reducedMotion="user"`, `useReducedMotion()`, imports `motion/react-client`, `AnimatePresence`, `layoutId`, drawer con drag y feedback en el control de origen. Solo transform/opacity (+ color para feedback); nunca `transition: all` ni animación de dimensiones/posición. `ViewTransition` es opcional y nunca debe romper foco, teclado o reduced motion. | Continuidad sin fricción ni pérdida de accesibilidad; Next 16 no requiere flag experimental para view transitions. |
| `D-057` | El rediseño ocupa `US-022`…`US-027` y `T-079`…`T-106`. Se retira la reserva anterior de `US-022` para legal; `F-LEGAL` queda al final y su historia se numerará cuando se planifique al cierre. | Evita huecos o colisiones con la antigua reserva de `memory.md`; legal nunca bloquea el rediseño. |

## Referencias aplicables

- **Vigente:** `docs/pantatallas/advent_blue_editorial_design_system.md`.
- **Plan e historias:** `docs/features/010-rediseno-ui.md`.
- **Histórico no normativo:** `docs/pantatallas/hearth_ekklesia_cms_design_system.md` y `docs/pantatallas/*/code.html`.
- **Código existente que se conserva funcionalmente:** rutas App Router, `src/features/*/{domain,data,application,actions}`, Prisma/RustFS, autorización, streaming `Range`, formularios y Server Actions.

## Plan técnico breve transversal

- **Arquitectura:** se mantiene `D-006`. `src/app` compone rutas; los componentes de cada feature viven en `presentation`; los primitivos compartidos en `src/components/ui`; providers en `src/components/providers`. RSC por defecto e islas cliente solo para tema, motion, menús, diálogos, drag, clipboard y audio.
- **Sin cambios de negocio:** no se modifican schema/migraciones, repositorios, dominio, casos de uso, autorización, Server Actions, endpoints de assets/upload ni contratos de persistencia. Si aparece un bug funcional no causado por el rediseño, se documenta y se solicita alcance separado; no se corrige de forma encubierta.
- **Compatibilidad incremental:** los alias técnicos Hearth que todavía consumen pantallas no migradas pueden mantenerse temporalmente, pero resuelven a la nueva paleta. Cada historia sustituye composición y clases; `US-027` elimina restos sin consumidores.
- **Tema:** script estático previo al pintado + `MotionProvider` cliente. `ThemeToggle` se conecta ya en `US-022` al AppBar y header actuales; `US-024` lo ubica dentro del menú de usuario sin perder el toggle público.
- **Accesibilidad:** foco visible y gestionado, landmarks, nombres accesibles, targets de 44 px, contraste por pares aprobados, estados no basados solo en color y reduced motion.
- **Verificación:** tests Vitest + React Testing Library por comportamiento, contratos visuales mínimos y regresiones de rutas/acciones existentes; `npm run test`, `lint`, `typecheck` y `build` al cierre de cada historia. Ningún test se elimina, omite o relaja para acomodar el rediseño.
- **Dependencias/assets:** única adición autorizada: `motion`. Sin `next-themes`, `framer-motion`, librerías de iconos, imágenes nuevas ni paquetes de QA nuevos.

## Secuencia de entrega

| Historia | Slice | Resultado utilizable inmediatamente |
|---|---|---|
| `US-022` | 0 — Sistema de diseño | Toda la app hereda la nueva base visual y el usuario puede cambiar claro/oscuro desde las cabeceras actuales. |
| `US-023` | 1 — Instalación y acceso | Instalación guiada, login y aceptación de invitación rediseñados, con foco, errores y contraseña accesibles. |
| `US-024` | 2 — Shell y navegación | Navegación admin responsive, rail activo, drawer móvil, menú de usuario, breadcrumbs y skip link. |
| `US-025` | 3 — Sitio público | Sitio global/por sede y todos sus módulos con composición tipográfica, audio propio, progreso y copia de cuentas. |
| `US-026` | 4 — Panel y CRUDs | Panel y todas las administraciones comparten patrones, estados, diálogos, toasts y listas animadas sin cambiar operaciones. |
| `US-027` | 5 — QA final | Contraste, teclado, reduced motion, responsive, bundle y gates documentados en verde o con limitaciones honestas. |

---

## `US-022` — Sistema de diseño Azul de Adviento y tema claro/oscuro

> **Estado: `[x]` Completada el 2026-12-19.** Evidencia: `npm run test` → 177 archivos / 606 tests en verde; `npm run lint`, `npm run typecheck` y `npm run build` (Next 16.5.3) en verde. Sin tests omitidos ni relajados.
>
> **Como** administrador o visitante de OpenChurch, **quiero** una identidad Azul de Adviento consistente, controles accesibles y la posibilidad de elegir tema claro u oscuro **para** usar cualquier pantalla con comodidad y continuidad visual.

- **Usabilidad al terminar:** las rutas existentes heredan la nueva paleta, tipografía y escala; quien instala, administra o visita puede alternar claro/oscuro desde las cabeceras actuales, conservar su elección y usar los primitivos con teclado y reduced motion. No hay una “galería de componentes” aislada: el tema está conectado a la app real.
- **Arquitectura / patrones:** tokens semánticos en Tailwind `@theme`, variantes dark por atributo, provider cliente compositor (`MotionConfig` + toaster), script inline estático, primitivos controlados y accesibles, RSC conservado en cabeceras con una isla `ThemeToggle`. No hay estado de negocio nuevo ni persistencia remota.

### Criterios de aceptación

1. **Dado** cualquier layout existente, **cuando** renderiza después de esta historia, **entonces** usa los tokens Azul de Adviento, Fraunces/DM Sans, escala fluida y hairlines; no quedan valores Hearth activos en `globals.css` y las pantallas todavía no rediseñadas conservan datos, rutas y operaciones.
2. **Dado** una primera visita sin preferencia guardada, **cuando** la página se pinta, **entonces** el script inline resuelve el tema del sistema antes del primer frame, fija `data-theme` y `color-scheme`, y no aparece flash claro/oscuro ni error de hidratación.
3. **Dado** una elección explícita, **cuando** pulso `ThemeToggle` y recargo, **entonces** se alterna `data-theme`, se conserva localmente la elección y durante el flip se aplica y retira `[data-theme-switching]` sin animaciones heredadas.
4. **Dado** el AppBar admin actual, **cuando** lo abro con sesión, **entonces** puedo cambiar el tema; **dado** el header público actual, **cuando** visito `/web`, **entonces** dispone del mismo control accesible. En `US-024` el control admin se trasladará al menú de usuario.
5. **Dado** el provider raíz, **cuando** se inspecciona, **entonces** usa `<MotionConfig reducedMotion="user">` y `motion/react-client`; `package.json`/lock contienen `motion` y no aparecen `framer-motion` ni `next-themes`.
6. **Dado** `prefers-reduced-motion: reduce`, **cuando** interactúo con un primitivo, **entonces** desaparecen transform/layout animados y solo se conserva opacidad/color para comunicar estado.
7. **Dado** Button, IconButton, InputField, Card, Badge, EmptyState, PageHeader, Skeleton y Progress, **cuando** se usan con ratón, teclado o lector de pantalla, **entonces** exponen etiquetas/estados correctos, foco visible, errores asociados y targets mínimos de 44 px en controles.
8. **Dado** Dialog o Drawer, **cuando** se abre desde un control, **entonces** tiene nombre accesible, contiene el foco, permite Escape y devuelve el foco al disparador al cerrar; no bloquea el foco fuera sin razón.
9. **Dado** CopyButton, **cuando** Clipboard escribe correctamente, **entonces** el propio botón cambia de “Copiar” a “Copiado”; **cuando** la API falla o no existe, **entonces** muestra error honesto y nunca éxito falso ni toast como único aviso.
10. **Dado** Toaster, **cuando** se informa un resultado sin origen visible, **entonces** usa una región viva adecuada, permite descartar y no desplaza contenido; no sustituye errores de campo ni confirmaciones locales.
11. **Dado** la implementación CSS/motion, **cuando** se revisa, **entonces** no hay `transition: all`, sombras pesadas, `backdrop-blur`, animaciones de `width/height/top/left` ni reveals continuos; press usa `scale(0.97)` y `touch-action: manipulation` donde aplique.
12. **Dado** los pares documentados en el design system, **cuando** se calcula contraste en claro y oscuro, **entonces** el texto normal alcanza ≥4.5:1; `success`/`warning` claros y ámbar se limitan a los usos accesibles documentados.
13. **Dado** viewport 320, 768 o 1440 px, **cuando** recorro las cabeceras y primitivos conectados, **entonces** no hay overflow horizontal accidental, targets recortados ni texto esencial solapado.
14. **Dado** el alcance, **cuando** reviso el diff, **entonces** no hay cambios en Prisma, dominio, datos, application, actions, APIs, auth, ScopeResolver ni contratos de formularios.
15. **Dado** el proyecto, **cuando** ejecuto `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`, **entonces** pasan sin tests omitidos y se registra el resultado real en `memory.md`.

### Tareas

- [x] `T-079`: Sincronizar la dirección `D-052` y tokens: actualizar `globals.css` con paleta claro/oscuro, `@custom-variant`, escala `clamp()`, tipografía, foco, `color-scheme`, guardia de switching y alias semánticos temporales; mantener el design system vigente y los motivos documentales ya aprobados.
- [x] `T-080`: Añadir `motion` a manifiesto/lock e integrar `MotionProvider` y script de tema en `layout.tsx`; implementar persistencia local, resolución inicial por sistema y ausencia de FOUC/hydration mismatch sin `next-themes`.
- [x] `T-081`: Migrar los primitivos existentes y crear Dialog, Drawer, Toaster, EmptyState, CopyButton, Skeleton, Progress, ThemeToggle y PageHeader con estados, teclado, foco, motion y feedback accesibles; sin lógica de negocio.
- [x] `T-082`: Conectar `ThemeToggle` al AppBar y `PublicHeader` existentes, comprobando que layouts reales heredan tokens y que no cambian props de datos, rutas, logout, scope ni contenido.
- [x] `T-083`: Añadir tests de tokens/pares de contraste, script y persistencia de tema, provider/reduced motion, foco de Dialog/Drawer, CopyButton/Toaster y cabeceras; ejecutar toda la suite, lint, typecheck y build y actualizar estados/bitácora.

**Notas técnicas de la entrega:**
- `motion@12.23.24` fijado en `package.json`/lock. `motion/react-client` exporta los proxies `motion.*` seguros para RSC (usados por el Toaster); `MotionConfig`/`AnimatePresence` se importan desde `motion/react` dentro de islas cliente porque la librería no los exporta en `react-client` (verificado con la documentación de Motion y el paquete instalado). No hay dependencia directa ni import de `framer-motion`/`next-themes`; `framer-motion` aparece solo como motor interno transitivo de `motion` en el lock.
- Puente temporal de contraste documentado en `docs/pantatallas/advent_blue_editorial_design_system.md`: las clases heredadas de estado resuelven a alias legibles (`success-ink`, `warning-ink`, `danger-ink`, `success-solid`, `on-success-ink`) sin alterar los indicadores normativos; se retira en `US-027`.
- El drag horizontal del Drawer se implementa en `US-024`/`T-089`; `US-022` entrega el primitivo con foco, Escape, nombre accesible y opacidad.
- **Corrección de revisión (Mayor, motivo declarado):** `AppBar` pasa `className="min-h-11"` al `ScopePicker` para cumplir los 44 px; `scope-picker.tsx` queda intacto por fuera de alcance y el test de AppBar cubre el target mínimo y la operación del selector sin relajar ninguna comprobación previa.
- Inspección visual real en 320/768/1440 px no disponible en este entorno (sin navegador); se verifican por contrato las clases `flex-wrap`, `min-h-11`/`h-11 w-11` y la ausencia de `overflow-hidden` en las cabeceras. `US-027` registra la matriz visual completa.

### Archivos permitidos/esperados

- **Modificar base:** `src/app/globals.css`, `src/app/layout.tsx`, `package.json`, `package-lock.json` (única dependencia: `motion`).
- **Primitivos y providers:** `src/components/ui/**` (migración de `button.tsx`, `icon-button.tsx`, `input-field.tsx`, `card.tsx`, `badge.tsx`, `section-header.tsx`; nuevos `dialog.tsx`, `drawer.tsx`, `toaster.tsx`, `empty-state.tsx`, `copy-button.tsx`, `skeleton.tsx`, `progress.tsx`, `theme-toggle.tsx`, `page-header.tsx` y tests); `src/components/providers/{motion-provider.tsx,theme-script.tsx}` y sus tests; `src/test/setup.ts` solo para mocks compartidos de APIs de navegador necesarios en pruebas.
- **Conexión usable:** `src/features/shell/presentation/app-bar.tsx`, `src/features/site/presentation/public-header.tsx` y tests de presentación asociados (`src/features/shell/presentation/**/*.test.{ts,tsx}`, `src/features/site/presentation/**/*.test.{ts,tsx}`); `src/app/layout.test.tsx` si se añade.
- **Documentación aprobada:** `docs/features/010-rediseno-ui.md`, `memory.md`, `AGENTS.md` y `docs/pantatallas/advent_blue_editorial_design_system.md`. **Motivo explícito para tocar `AGENTS.md` y el design system:** el usuario aprobó sustituir Hearth y registrar/sincronizar `D-052`; no es un cambio visual improvisado. `memory.md` y este feature registran avance y evidencia.
- **No tocar:** `docs/pantatallas/hearth_ekklesia_cms_design_system.md` (histórico), `prisma/**`, `src/proxy.ts`, `src/features/*/{domain,data,application,actions}/**`, `src/app/api/**`, `next.config.ts`, Docker ni otras páginas/features de presentación.

---

## `US-023` — Instalación y acceso editorial

> **Estado: `[ ]` Pendiente.**
>
> **Como** persona que instala o accede a OpenChurch, **quiero** un wizard y formularios de acceso claros, con transiciones comprensibles y errores recuperables **para** completar la configuración o entrar sin fricción.

- **Usabilidad al terminar:** `/setup`, `/login` e `/invitacion/[token]` comparten el lenguaje editorial; el wizard conserva datos entre pasos, guía el foco, permite soltar/seleccionar logo y resume errores; login e invitación permiten revelar contraseña sin cambiar autenticación.

### Criterios de aceptación

1. **Dado** un avance o retroceso del wizard, **cuando** cambia el paso, **entonces** `AnimatePresence mode="wait"` usa dirección coherente, el encabezado recibe foco y reduced motion elimina el desplazamiento.
2. **Dado** el progreso, **cuando** avanzo, **entonces** distingue completado/actual/pendiente con texto y `aria-current="step"`, no solo con color.
3. **Dado** un paso ya cumplimentado, **cuando** voy y vuelvo o envío el último paso, **entonces** todos los valores y el archivo siguen presentes en el `FormData`; montar solo el paso activo no puede perder campos ni logo.
4. **Dado** el dropzone, **cuando** selecciono por teclado o arrastro PNG/JPEG/WebP ≤2 MB, **entonces** veo preview y nombre; SVG, >2 MB o tipo inválido conserva el rechazo de `validateLogo` y revoca las object URLs al sustituir/desmontar.
5. **Dado** errores de servidor en otro paso, **cuando** se recibe el estado, **entonces** vuelvo al primer paso con error, un resumen enlaza a los campos, los valores permanecen y el foco llega al resumen/encabezado de forma anunciada.
6. **Dado** login o aceptación de invitación, **cuando** pulso mostrar/ocultar contraseña, **entonces** cambia el tipo del campo con nombre accesible/estado y no se alteran credenciales, cookie, token ni Server Action.
7. **Dado** un envío pendiente o fallido, **cuando** se resuelve, **entonces** hay estado pending/error/éxito honesto, sin dobles envíos ni éxito si la acción falló.
8. **Dado** los flujos previos, **cuando** ejecuto las regresiones, **entonces** instalación → panel, guard de instalación, login/logout e invitación mantienen sus contratos y los cuatro comandos de verificación pasan.

### Tareas

- [ ] `T-084`: Rediseñar `SetupWizard` y `WizardProgress`; añadir navegación direccional con `mode="wait"`, foco al encabezado, estados de progreso y serialización completa de valores/archivo entre pasos.
- [ ] `T-085`: Crear dropzone accesible con preview y resumen de errores enlazado; reutilizar `validateLogo` y el contrato actual de `setupAction` sin tocar dominio ni acciones.
- [ ] `T-086`: Aplicar acceso editorial a login e invitación, crear/reutilizar `PasswordField` y conectar pending/error/éxito sin cambiar sesión, invitación ni rutas públicas de acceso.
- [ ] `T-087`: Tests de dirección/foco/reduced motion, conservación de FormData/File, dropzone, resumen de errores, reveal y flujos completos; suite + lint/typecheck/build.

### Archivos permitidos/esperados

- `src/features/setup/presentation/**` y `src/features/setup/__tests__/**` (incluye nuevos `setup-step.tsx`, `logo-dropzone.tsx`, `setup-error-summary.tsx` y tests).
- `src/app/(setup)/setup/page.tsx` solo si cambia la composición; `src/app/(auth)/layout.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/invitacion/[token]/page.tsx` y sus tests solo para composición.
- `src/features/auth/presentation/login-form.tsx` y `src/features/auth/presentation/__tests__/**`; `src/features/users/presentation/accept-invitation-form.tsx` y su test.
- `src/components/ui/password-field.tsx` y su test; reutilización sin cambios de los demás primitivos.
- `docs/features/010-rediseno-ui.md`, `memory.md`.
- **No tocar:** setup/auth/users `domain`, `data`, `application`, `actions`, `src/proxy.ts`, Prisma, storage ni APIs.

---

## `US-024` — Shell administrativo y navegación adaptable

> **Estado: `[ ]` Pendiente.**
>
> **Como** usuario administrativo, **quiero** navegar por el panel con orientación clara en escritorio y móvil **para** llegar a cada módulo y controlar mi cuenta sin perder contexto.

- **Usabilidad al terminar:** el admin tiene rail activo con continuidad visual, sidebar colapsable, drawer móvil gestual y accesible, menú desde avatar con tema/logout, breadcrumbs reales y skip link; scope y permisos siguen intactos.

### Criterios de aceptación

1. **Dado** una ruta admin, **cuando** cambio de sección, **entonces** el rail activo usa `layoutId`, corresponde a la ruta real y no duplica indicadores ni cambia entradas/permiso de navegación.
2. **Dado** escritorio, **cuando** colapso/expande el sidebar, **entonces** conserva acceso y nombre accesible a todos los destinos; el cambio no anima `width` ni oculta el foco.
3. **Dado** móvil, **cuando** abro el drawer, **entonces** puedo cerrarlo con botón, Escape, overlay o drag horizontal con `dragElastic`/momentum; focus trap y retorno al disparador funcionan también sin gesto.
4. **Dado** el avatar, **cuando** abro el menú, **entonces** puedo recorrerlo por teclado, cambiar tema sin cerrarlo inesperadamente y cerrar sesión con la acción existente; Escape devuelve foco al avatar.
5. **Dado** cualquier página admin, **cuando** uso Tab por primera vez o consulto breadcrumbs, **entonces** el skip link lleva a `<main>` y las migas reflejan ruta/ámbito reales sin enlaces inventados.
6. **Dado** reduced motion o navegación por teclado, **cuando** se evalúa la `ViewTransition` opcional, **entonces** se omite si puede afectar foco/comprensión; nunca se añade `experimental.viewTransition` ni se sacrifica accesibilidad por activarla.
7. **Dado** scope global/sede y usuario con permisos limitados, **cuando** navego, **entonces** `ScopePicker`, deep-links y autorización conservan exactamente su comportamiento.
8. **Dado** 320/768/1440 px y los checks, **entonces** no hay overflow ni controles <44 px y tests/lint/typecheck/build pasan.

### Tareas

- [ ] `T-088`: Recomponer `AppShell`, `Sidebar`, `AppBar` y `MobileNav` con landmarks, rail `layoutId`, colapso no animado en dimensiones y skip link/main id.
- [ ] `T-089`: Implementar drawer móvil sobre el primitivo accesible con drag, dismiss por momentum, foco y reduced motion.
- [ ] `T-090`: Crear menú de usuario desde avatar con tema y `LogoutButton`, más breadcrumbs derivados de rutas reales; conservar `ScopePicker` y `nav-items`.
- [ ] `T-091`: Evaluar e integrar `ViewTransition` solo si supera reduced motion/teclado/foco; dejarla fuera si no aporta una transición segura, sin configuración experimental.
- [ ] `T-092`: Tests de navegación activa, colapso, menú/teclado, drawer/gestos con mocks deterministas, skip link/breadcrumbs, scope y regresiones; suite + gates.

### Archivos permitidos/esperados

- `src/features/shell/presentation/**` (incluye nuevos `user-menu.tsx`, `breadcrumbs.tsx`, `skip-link.tsx`, `admin-drawer.tsx`, `navigation-transition.tsx` opcional y tests).
- `src/features/auth/presentation/logout-button.tsx` solo para integración visual en el menú y su test; `src/app/(admin)/admin/layout.tsx` solo composición.
- `src/components/ui/{drawer,dialog,theme-toggle}.tsx` solo si una integración demuestra un defecto del primitivo, declarado en bitácora, con tests.
- `docs/features/010-rediseno-ui.md`, `memory.md`.
- **No tocar:** `src/features/shell/application/**`, `domain/**`, `actions/**`, auth fuera de `logout-button`, páginas de módulos, `src/proxy.ts`, Prisma ni APIs.

---

## `US-025` — Sitio público editorial tipográfico

> **Estado: `[ ]` Pendiente.**
>
> **Como** visitante, **quiero** descubrir la iglesia, leer contenidos, escuchar prédicas, consultar eventos/proyectos y copiar cuentas en una experiencia editorial sin imágenes **para** encontrar y usar la información con claridad.

- **Usabilidad al terminar:** `/web` y `/web/[sede]`, blog, prédicas, eventos, proyectos y ofrendar tienen hero/tarjetas tipográficos, header sticky, una única entrada de hero, reproductor propio sobre audio real, progreso animado y copia confirmada en el botón.

### Criterios de aceptación

1. **Dado** cualquier ruta pública rediseñada, **cuando** carga, **entonces** no solicita portadas/logos ni assets visuales nuevos; wordmark, hero y tarjetas usan contenido real y no se borran binarios/campos del admin.
2. **Dado** el hero global o de sede, **cuando** entra, **entonces** el nombre usa escala fluida/balance sobre cuadrícula con regla vertical y metadatos disponibles; hay una sola secuencia de entrada y ningún reveal por sección/scroll.
3. **Dado** un metadato ausente, **cuando** se compone el hero o una tarjeta, **entonces** se omite con honestidad; nunca se inventan horario, fecha, sede, cifra o contenido.
4. **Dado** el header sticky, **cuando** hago scroll o cambio tema, **entonces** conserva navegación y contraste con hairline/superficie, sin `backdrop-blur`, y los targets son ≥44 px.
5. **Dado** una prédica publicada, **cuando** uso play/pausa, seek, tiempo o mute, **entonces** los controles propios operan un `<audio>` real accesible con `preload="none"` y la URL existente; hay fallback nativo sin JS y `Range` del servidor queda intacto.
6. **Dado** un evento, **cuando** veo lista/detalle, **entonces** fecha/hora/lugar y sedes usan los datos y zona horaria ya resueltos, con cifras tabulares y sin duplicar eventos compartidos.
7. **Dado** un proyecto, **cuando** cambia su progreso real, **entonces** el número hace pop-in sin animar dimensiones y reduced motion usa solo opacidad; el cálculo sigue viniendo de `calculateProgress`, nunca de donaciones.
8. **Dado** `/web/[sede]/ofrendar`, **cuando** copio una cuenta, **entonces** el botón confirma “Copiado” o muestra error real; el formulario conserva creación `pending`, anti-abuso y validación por slug/cuenta sin introducir pagos online.
9. **Dado** blog y demás detalles, **cuando** leo, **entonces** los párrafos siguen escapados, con medida de lectura ≤65 ch, estados vacíos/error/404 honestos y datos publicados únicamente.
10. **Dado** 320/768/1440 px, teclado/reduced motion y los comandos de verificación, **entonces** no hay overflow, los recorridos existentes pasan y no se modifica lógica pública ni API.

### Tareas

- [ ] `T-093`: Rediseñar layout público, `PublicHeader`, `Hero`, `SectionLinks`, `SedeList`, `ContactFooter` y home global/sede con wordmark, grid editorial, una entrada y toggle; retirar dependencia pública de imágenes.
- [ ] `T-094`: Aplicar composición tipográfica a listados/detalles/estados de blog y eventos, conservando repositorios, fechas, párrafos, filtros de publicación y `notFound()`.
- [ ] `T-095`: Crear reproductor cliente accesible sobre `<audio>` real y aplicarlo a prédicas públicas; conservar fuente, `preload`, fallback nativo y endpoint `Range` sin cambios.
- [ ] `T-096`: Rediseñar proyectos y ofrendar con progreso/number pop-in, `CopyButton` por cuenta y formulario actual; completar estados vacíos/404 y selector `/web/ofrendar`.
- [ ] `T-097`: Tests de ausencia de imágenes/assets, contenido real, una entrada, controles audio, fechas sin duplicados, progreso, clipboard, donación y regresiones de todas las rutas; suite + gates.

### Archivos permitidos/esperados

- `src/app/(public)/web/**` (páginas, layout, loading/error/not-found si se añaden y tests); `src/features/site/presentation/**` y sus tests.
- Blog: `src/features/blog/presentation/{post-card,post-detail,posts-empty-state}.tsx` y `__tests__/public-post-components.test.tsx`.
- Prédicas: `src/features/sermons/presentation/{sermon-card,sermon-detail,sermons-empty-state}.tsx`, nuevo `audio-player.tsx` y tests públicos.
- Eventos: `src/features/events/presentation/{event-card,public-events-calendar,events-empty-state}.tsx` y tests públicos.
- Proyectos: `src/features/projects/presentation/{project-card,project-detail,projects-empty-state,progress-bar}.tsx` y tests públicos.
- Donaciones: `src/features/donations/presentation/donation-form.tsx`, sus tests públicos y componentes nuevos exclusivamente visuales para cuentas si hacen falta.
- `docs/features/010-rediseno-ui.md`, `memory.md`, `docs/pantatallas/advent_blue_editorial_design_system.md` solo si se precisa una regla pública ya aprobada.
- **No tocar:** `domain`, `data`, `application`, `actions` de ninguna feature; `/api/assets/**`, `/api/uploads/**`, admin, Prisma/RustFS, assets nuevos ni dependencias.

---

## `US-026` — Panel y CRUDs coherentes

> **Estado: `[ ]` Pendiente.**
>
> **Como** usuario con permisos administrativos, **quiero** que panel y CRUDs compartan jerarquía, filtros, formularios y feedback **para** gestionar contenido y configuración con rapidez y sin errores evitables.

- **Usabilidad al terminar:** panel global/por sede, blog, prédicas, eventos, proyectos, donaciones, cuentas, usuarios, sedes y personalizar usan encabezado, filtros, tablas responsive, estados vacíos/carga/error, secciones de formulario, confirmaciones y toasts coherentes, conservando cada operación y permiso actual.

### Criterios de aceptación

1. **Dado** cualquier módulo admin, **cuando** lo abro, **entonces** presenta `PageHeader`, acción primaria identificable, filtros solo si resuelven recuperación y contenido con jerarquía común, sin tarjetas anidadas ni métricas inventadas.
2. **Dado** una tabla en 320/768 px, **cuando** no cabe, **entonces** se convierte en filas apiladas con labels o scroll explícito sin perder acciones, montos, fechas ni números tabulares.
3. **Dado** datos cargando/vacíos/error/éxito, **cuando** cambia el estado, **entonces** skeleton reproduce geometría real sin retrasos artificiales, EmptyState propone una acción válida y el error permite reintentar/corregir sin borrar entradas.
4. **Dado** un formulario, **cuando** lo completo o falla, **entonces** agrupa secciones, mantiene labels/hints/errores y valores, conserva validaciones de dominio y distingue guardar de acciones destructivas.
5. **Dado** cancelar evento, desactivar cuenta u otra operación destructiva **ya existente**, **cuando** la invoco, **entonces** un Dialog accesible explica consecuencia y confirma en el origen; no se añaden deletes ni permisos nuevos.
6. **Dado** una fila que sale de la vista por filtro, confirmación o desactivación existente, **cuando** se actualiza la lista, **entonces** `layout`/`AnimatePresence mode="popLayout"` mantiene continuidad sin animar dimensiones y reduced motion usa opacidad.
7. **Dado** un resultado sin control visible, **cuando** termina, **entonces** Toaster lo anuncia; si el control sigue visible, el feedback permanece en ese control y no hay toast redundante.
8. **Dado** roles, scope global/sede y acciones directas, **cuando** se ejecutan las regresiones, **entonces** autorización, aislamiento, uploads, publicación, checklist, confirmación de donaciones y personalización conservan sus contratos; no se cambian Server Actions.
9. **Dado** todos los módulos y los cuatro comandos, **cuando** finaliza la historia, **entonces** no quedan pantallas admin Hearth sin migrar, no hay controles falsos y tests/lint/typecheck/build pasan.

### Tareas

- [ ] `T-098`: Crear patrones admin compartidos (filtros, tabla responsive, secciones de formulario y confirmación) y aplicarlos a blog/prédicas, conservando upload/publicación y estados reales.
- [ ] `T-099`: Migrar eventos/proyectos —calendario, selección de sedes, checklist y progreso— a patrones y motion de listas sin cambiar reglas temporales, permisos ni cálculo.
- [ ] `T-100`: Migrar donaciones/cuentas con badges accesibles, montos tabulares, confirmación idempotente y reportes reales, sin pasarelas ni cambios de estado de negocio.
- [ ] `T-101`: Migrar panel global/por sede, usuarios/roles, sedes y personalizar; conservar scope, invitaciones, logo/RustFS, indicadores y textos completos sin overflow.
- [ ] `T-102`: Tests por módulo de estados, responsive, foco/diálogos/toasts/listas y regresiones funcionales/autorización existentes; revisión de ausencia de Hearth admin + suite/lint/typecheck/build.

### Archivos permitidos/esperados

- **Patrones compartidos nuevos:** `src/components/ui/{data-table,filter-bar,form-section,confirm-dialog}.tsx` y tests; primitivos `US-022` se reutilizan.
- **Panel:** `src/features/panel/presentation/**` y tests.
- **Blog:** `src/features/blog/presentation/{post-form,posts-panel}.tsx` y tests admin asociados.
- **Prédicas:** `src/features/sermons/presentation/{sermon-form,sermons-panel}.tsx` y tests admin asociados.
- **Eventos:** `src/features/events/presentation/{event-form,events-calendar}.tsx` y tests admin asociados.
- **Proyectos:** `src/features/projects/presentation/{project-form,projects-panel,checklist-panel}.tsx` y tests admin asociados.
- **Donaciones/cuentas:** `src/features/donations/presentation/{donations-panel,donation-report,accounts-panel,bank-account-form}.tsx` y tests admin asociados.
- **Usuarios/sedes/personalizar:** `src/features/users/presentation/{users-panel,roles-panel}.tsx`, `src/features/sedes/presentation/{sedes-manager,sede-form}.tsx`, `src/features/site/presentation/site-settings-form.tsx` y tests asociados.
- `src/app/(admin)/admin/**` solo composición de páginas, loading/error y tests; `docs/features/010-rediseno-ui.md`, `memory.md`.
- **No tocar:** presentación pública ya migrada salvo defecto declarado, `domain`, `data`, `application`, `actions`, matriz de permisos, `src/proxy.ts`, Prisma, APIs, package/lock ni nuevas operaciones CRUD.

---

## `US-027` — QA integral del rediseño

> **Estado: `[ ]` Pendiente.**
>
> **Como** coordinador del proyecto, **quiero** una verificación final de accesibilidad, responsive, movimiento, bundle y regresiones **para** aceptar el rediseño completo con evidencia fiable.

- **Usabilidad al terminar:** existe una matriz de QA con resultados reproducibles; las rutas y flujos rediseñados funcionan en claro/oscuro, teclado y reduced motion, y cualquier limitación de entorno queda explícita en vez de afirmar una validación no ejecutada.

### Criterios de aceptación

1. **Dado** la matriz de rutas públicas/admin/setup/acceso, **cuando** se revisa en claro y oscuro, **entonces** todos los pares de texto usados cumplen ≥4.5:1 y los estados no dependen solo del color.
2. **Dado** solo teclado, **cuando** recorro navegación, wizard, menús, diálogos, drawer, formularios y audio, **entonces** foco visible, focus trap, Escape, retorno de foco, skip link y orden de Tab son correctos.
3. **Dado** targets táctiles y viewports 320/768/1440, **cuando** inspecciono contenido corto/largo/vacío/error, **entonces** controles son ≥44 px, no hay overflow/solapes y las tablas conservan datos/acciones.
4. **Dado** `prefers-reduced-motion: reduce`, **cuando** recorro los flujos, **entonces** no hay transform/layout/drag animado ni secuencia de hero; solo opacidad/color de feedback.
5. **Dado** el build, **cuando** inspecciono imports y salida, **entonces** el cliente usa `motion/react-client`, no hay `framer-motion`, `next-themes`, flag `experimental.viewTransition` ni assets nuevos; no se afirma una cifra de bundle sin medirla.
6. **Dado** los flujos críticos, **cuando** ejecuto regresiones, **entonces** setup, login/logout, invitación, scope/roles, CRUDs, uploads/RustFS, audio `Range`, publicación, eventos compartidos, checklist, donaciones y clipboard mantienen comportamiento.
7. **Dado** `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`, **cuando** finaliza QA, **entonces** los cuatro resultados reales quedan registrados; cualquier inspección visual no disponible se marca pendiente con pasos, no como verde.
8. **Dado** el roadmap, **cuando** `US-022`…`US-027` están aprobadas, **entonces** `F-10` queda completada y `F-LEGAL` permanece como última fase sin numerar hasta su planificación al cierre, sin bloquear la entrega.

### Tareas

- [ ] `T-103`: Ejecutar y documentar matriz de contraste claro/oscuro, foco/teclado/focus trap, targets 44 px, reduced motion y responsive 320/768/1440 en todas las familias de pantalla; corregir solo defectos visuales dentro del alcance acumulado.
- [ ] `T-104`: Auditar bundle/imports y ausencia de dependencias/assets/config no autorizados; revisar diff completo y restos Hearth activos, eliminando solo alias sin consumidores.
- [ ] `T-105`: Ejecutar regresiones funcionales y tests de accesibilidad/contratos del rediseño, más `npm run test`, `lint`, `typecheck` y `build`; no omitir ni relajar tests.
- [ ] `T-106`: Registrar evidencia, limitaciones y cierre de `F-10` en este documento y `memory.md`; dejar `F-LEGAL` al final sin planificar ni numerar todavía.

### Archivos permitidos/esperados

- Tests nuevos de QA bajo `src/test/redesign/**` y tests existentes de `src/components/**`, `src/app/**`, `src/features/*/presentation/**` solo para corregir regresiones reales.
- Correcciones limitadas a archivos permitidos por `US-022`…`US-026`; cada una debe citar el criterio QA que resuelve. No se autorizan cambios de dominio/datos/application/actions/API para “aprovechar” QA.
- `docs/features/010-rediseno-ui.md`, `memory.md`, `AGENTS.md` solo si una regla vigente necesita precisión por evidencia, y `docs/pantatallas/advent_blue_editorial_design_system.md` para registrar pares/limitaciones verificadas.
- **Sin dependencias nuevas, assets, commits, cambios legales ni operaciones de publicación.**

---

## Cierre y relación con `F-LEGAL`

`F-10` termina después de `US-027`. La última funcionalidad del roadmap continúa siendo **`F-LEGAL — Privacidad, términos, consentimientos y publicación`**. Su antigua reserva `US-022` queda expresamente retirada por `D-057`; recibirá el siguiente número libre cuando se planifique al cierre o cuando el usuario la solicite. No se preguntan ni bloquean textos legales durante este rediseño.
