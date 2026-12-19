---
name: "Azul de Adviento — editorial tipográfico (histórico)"
description: "Dirección visual histórica de OpenChurch, entregada en la primera iteración de US-022 y supersedida por la base Gris oscuro + azul."
status: "Histórico desde D-059 (2026-12-19); no normativo"
---

# Azul de Adviento — editorial tipográfico

> **Documento histórico no normativo.** El usuario rechazó esta base después de la primera entrega de `US-022`. `D-059` supersede `D-052`, y `D-060`/`D-061` superseden `D-055`. La referencia vigente es [`graphite_blue_design_system.md`](./graphite_blue_design_system.md). El resto se conserva únicamente como evidencia de la decisión y entrega anteriores; no debe aplicarse a nuevas pantallas.

## 1. Propósito y alcance

Este documento fue el sistema visual normativo para **OpenChurch** (`D-004`) dentro del rediseño integral `F-10` (`D-052`). Sustituyó a Hearth en su momento y quedó histórico al aprobarse la base Gris oscuro + azul (`D-059`).

La dirección buscaba una interfaz serena, moderna y editorial: la jerarquía nacía de la tipografía, el espacio, las hairlines y el contenido real, no de imágenes decorativas, sombras o efectos de cristal.

## 2. Principios

1. **Contenido como estructura.** Nombres de iglesia y sede, títulos, fechas, horarios y metadatos componen la página.
2. **Editorial, no recargado.** Fraunces da voz a los titulares; DM Sans hace legibles lectura, formularios y datos.
3. **Capas por tono.** Lienzo, superficie e inset se distinguen por color y hairlines de 1 px; sin sombras pesadas ni `backdrop-blur`.
4. **Público tipográfico.** Hero, tarjetas y cabecera pública no dependen de imágenes. No se añaden imágenes, ilustraciones, paquetes de iconos ni otros assets visuales.
5. **Movimiento con propósito.** Explica cambios de estado y conserva la continuidad; nunca retrasa una tarea frecuente ni sustituye al feedback.
6. **Accesibilidad verificable.** Contraste de texto ≥ 4.5:1, foco visible, objetivos de 44 × 44 px, operación por teclado y `prefers-reduced-motion`.
7. **Marca conservada.** La interfaz se llama OpenChurch; no reaparece “Ekklesia CMS” como marca.

## 3. Paleta

### 3.1 Tema claro

| Token | Valor | Uso |
|---|---:|---|
| `background` | `#F3F6FA` | Lienzo general |
| `surface` | `#FFFFFF` | Tarjetas, formularios, diálogos y superficies de lectura |
| `ink` | `#101C2C` | Texto principal |
| `ink-2` | `#5B6775` | Metadatos y texto secundario |
| `primary` | `#244C8C` | Acción primaria, enlaces y selección |
| `primary-soft` | `#DCE8F6` | Selección y fondos de énfasis azul |
| `accent` | `#C08A3E` | Acento ámbar puntual |
| `line` | `#D3DDE9` | Hairlines y separadores |
| `success` | `#2E8B6B` | Indicador no textual de éxito |
| `warning` | `#A87519` | Indicador no textual de pendiente/advertencia |
| `danger` | `#C24B4B` | Error o acción destructiva, solo en pares contrastados |

### 3.2 Tema oscuro

| Token | Valor | Uso |
|---|---:|---|
| `background` | `#0C1622` | Lienzo general |
| `surface` | `#14202F` | Tarjetas, formularios, diálogos y superficies de lectura |
| `ink` | `#E6EDF5` | Texto principal |
| `ink-2` | `#A9B8C9` | Metadatos y texto secundario |
| `primary` | `#77A9E8` | Acción primaria, enlaces y selección |
| `primary-soft` | `#1E3A5C` | Selección y fondos de énfasis azul |
| `accent` | `#E2B45E` | Acento ámbar puntual y warning |
| `line` | `#2A3A4D` | Hairlines y separadores |
| `success` | `#69C5A2` | Variante clara accesible del verde aprobado |
| `warning` | `#E2B45E` | Variante clara accesible; comparte el ámbar oscuro |
| `danger` | `#F09A9A` | Variante clara accesible del rojo aprobado |

Las tres variantes semánticas oscuras completan la paleta aprobada para que los mensajes sigan siendo legibles; no alteran los colores base de marca.

### 3.3 Pares permitidos y contraste

El requisito ≥ 4.5:1 se aplica al **par texto/fondo real**, no a cualquier combinación arbitraria de tokens.

| Par | Ratio de referencia | Regla |
|---|---:|---|
| Claro: `ink` / `background` o `surface` | > 12:1 | Texto principal |
| Claro: `ink-2` / `background` | 5.32:1 | Texto secundario |
| Claro: `ink-2` / `surface` | 5.77:1 | Texto secundario |
| Claro: `primary` / `surface` | 8.44:1 | Enlaces y texto de acción |
| Claro: blanco / `primary` | 8.44:1 | Botón primario |
| Claro: `primary` / `primary-soft` | 6.80:1 | Selección |
| Claro: `ink` / `accent` | 5.67:1 | Texto sobre ámbar |
| Claro: `danger` / `surface` y blanco / `danger` | 4.77:1 | Error/destructivo |
| Oscuro: `ink-2` / `background` | 9.00:1 | Texto secundario |
| Oscuro: `ink-2` / `surface` | 8.13:1 | Texto secundario |
| Oscuro: `primary` / `surface` | 6.75:1 | Enlaces y texto de acción |
| Oscuro: `background` / `primary` | 7.48:1 | Botón primario |
| Oscuro: `primary` / `primary-soft` | 4.75:1 | Selección |
| Oscuro: `accent` / `surface` | 8.55:1 | Acento y warning |
| Oscuro: `success` / `surface` | 7.91:1 | Éxito |
| Oscuro: `danger` / `surface` | 7.67:1 | Error/destructivo |

Restricciones importantes:

- En claro, `success` y `warning` se usan como punto, icono, borde o barra **acompañados de texto `ink`**; no como texto pequeño sobre blanco ni como fondo con texto blanco (no llegan a 4.5:1).
- El ámbar claro `#C08A3E` no se usa como texto pequeño sobre blanco o lienzo; puede llevar texto `ink` o actuar como indicador con etiqueta legible.
- `danger` claro se coloca sobre `surface` (#FFFFFF), no directamente sobre el lienzo (#F3F6FA), donde la pareja queda por debajo del mínimo.
- Ningún estado depende solo del color: siempre hay texto, icono accesible o cambio de forma/posición.

**Puente temporal de contraste (`US-022`).** Las pantallas aún no migradas consumen `text-success`, `text-warning`, `text-danger`, `bg-success` y `text-on-success` como texto pequeño. Para que ningún texto quede por debajo de 4.5:1, `globals.css` redirige esas clases a alias legibles derivados de la paleta aprobada: `success-ink` `#1D6A50`, `warning-ink` `#8A5B12`, `danger-ink` `#B23B3B`, `success-solid` `#1D6A50` y `on-success-ink` `#FFFFFF` (en oscuro: `#69C5A2`, `#E2B45E`, `#F09A9A`, `#69C5A2` y `#0C1622`). Los indicadores normativos de la tabla no cambian. `US-026` migra los consumidores y `US-027` retira el puente sin dejar valores Hearth activos.

## 4. Tipografía

- **Display:** Fraunces, peso 500–600, `text-wrap: balance`; sin párrafos largos en serif.
- **UI y lectura:** DM Sans, cuerpo normal de 16 px, lectura larga limitada a `max-w-[65ch]`.
- **Datos:** `tabular-nums` para moneda, fechas, horas, progreso y números de cuenta.

| Nivel | Escala fluida | Uso |
|---|---|---|
| `display-hero` | `clamp(3rem, 8vw, 7rem)` | Nombre de iglesia/sede en el hero |
| `display-lg` | `clamp(2.5rem, 5vw, 5rem)` | Titular editorial excepcional |
| `headline-lg` | `clamp(2rem, 3vw, 3.25rem)` | Título de página |
| `headline-md` | `clamp(1.5rem, 2vw, 2rem)` | Sección o diálogo |
| `title-lg` | `1.125rem / 1.75rem` | Tarjeta o bloque |
| `title-md` | `1rem / 1.5rem` | Control o fila destacada |
| `body-lg` | `1rem / 1.75rem` | Lectura principal |
| `body-md` | `0.875rem / 1.5rem` | UI densa |
| `body-sm` | `0.8125rem / 1.375rem` | Metadatos; nunca texto esencial diminuto |
| `label` | `0.75rem / 1rem` | Etiquetas cortas; mayúsculas solo en eyebrow breve |

## 5. Espacio, forma y profundidad

- Ritmo de 4/8 px; separación de secciones más generosa que la de controles.
- Radios: 8 px en botones/inputs, 12 px en tarjetas, píldora solo para badges/avatar.
- Hairline de 1 px con `line`; capas por `background → surface → inset`, sin elevar con sombras pesadas.
- Objetivos interactivos mínimos de 44 × 44 px, también en iconos, toggles, menús y controles del reproductor.
- Foco visible de al menos 2 px, no dependiente de `outline: none` sin sustituto.

## 6. Tema claro/oscuro

- Tailwind usa exactamente la variante `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *))`.
- `<html>` recibe `data-theme="light|dark"` mediante un script inline previo al primer pintado. Sin preferencia explícita guardada se resuelve con `prefers-color-scheme`; una elección explícita se conserva localmente, sin cuenta ni base de datos.
- El script es estático, no incorpora datos del usuario y evita FOUC y hydration mismatch. `color-scheme` acompaña al tema para controles nativos.
- Durante el cambio se activa `[data-theme-switching] * { transition: none !important }` y se retira inmediatamente después del flip.
- `ThemeToggle` aparece en el menú de usuario del admin y en el header público. Mientras se construye ese menú en `US-024`, `US-022` lo conecta al AppBar actual para no entregar un control inaccesible.
- No se usa `next-themes`.
- Implementación en `US-022`: la preferencia explícita se guarda en `localStorage` con la clave `openchurch-theme`; el script y el toggle emiten `openchurch-theme-change` para sincronizar varias islas, y `<html>` lleva `suppressHydrationWarning` porque el script fija `data-theme` antes de la hidratación. La guardia es `[data-theme-switching] * { transition: none !important }`, aplicada durante el flip y retirada en el siguiente tick.

## 7. Movimiento y feedback

- Provider cliente con `<MotionConfig reducedMotion="user">`; ramas personalizadas consultan `useReducedMotion()`. En App Router, los elementos animados se importan como `motion/react-client` (proxies seguros para RSC); `MotionConfig`, `AnimatePresence` y `useReducedMotion` se importan desde `motion/react` dentro de islas cliente, que es donde la librería los exporta (`motion@12.23.24`, verificado con la documentación de Motion). No se importa `framer-motion` directamente: aparece solo como dependencia transitiva interna del paquete `motion` en el lock.
- Solo `transform` y `opacity` para movimiento; color/opacidad para feedback. Prohibido animar `width`, `height`, `top`, `left` y prohibido `transition: all`.
- Acciones frecuentes: entrada instantánea y salida con fade de 100–150 ms.
- Press mediante `:active` o `whileTap` con `scale(0.97)` y `touch-action: manipulation`.
- `AnimatePresence mode="wait"` para pasos del wizard y `mode="popLayout"` cuando una fila sale de la vista; `layoutId` para continuidad botón → diálogo o rail activo; `drag="x"` + `dragElastic` para drawer móvil.
- El sitio público ejecuta **una sola secuencia de entrada** del hero. No hay reveals al hacer scroll ni animación escalonada de cada tarjeta.
- Con reduced motion se eliminan transform/layout/drag animado y se conserva solo el cambio de opacidad/color necesario.
- La confirmación ocurre en el control de origen: “Copiar” → “Copiado”. Toast solo para resultados sin origen visible; errores siempre recuperables y honestos.
- Los primitivos usan `.pressable` con una lista explícita de propiedades (`color`, `background-color`, `border-color`, `opacity`) y solo añaden `transform` (`scale(0.97)` en `:active`) bajo `prefers-reduced-motion: no-preference`; la entrada de diálogos se resuelve con `starting:` y opacidad. Con reduced motion las transiciones CSS quedan instantáneas y `MotionConfig` conserva opacidad/color.

## 8. Lenguaje de componentes

- **Button/IconButton:** variantes primary, secondary, ghost y danger; estados hover, focus-visible, pressed, disabled y pending.
- **InputField/PasswordField:** label persistente, hint y error asociados por `aria-describedby`, datos conservados al fallar.
- **Card/Badge/PageHeader:** jerarquía editorial, sin tarjetas anidadas innecesarias ni badges decorativos.
- **Dialog/Drawer:** nombre accesible, focus trap, Escape, retorno de foco al disparador y cierre no destructivo.
- **Toaster:** región viva; no sustituye la confirmación local cuando existe un control visible.
- **EmptyState/Skeleton/Progress:** representan geometría y estado reales; no fabrican datos ni progreso.
- **CopyButton:** éxito y error se anuncian en el propio botón; nunca muestra “Copiado” si la escritura falló.
- **ThemeToggle:** nombre accesible que comunica acción y estado, con target de 44 px.

## 9. Responsive y contenido real

- **320 px:** una columna, navegación en drawer, tablas convertidas en tarjetas con labels o scroll con indicación; sin overflow horizontal accidental.
- **768 px:** grupos de dos columnas solo cuando mejoran la lectura; formularios sin estirarse innecesariamente.
- **1440 px:** rail/sidebar persistente y contenido con ancho máximo deliberado; el hero usa cuadrícula, regla vertical y metadatos.
- Se prueban nombres largos, valores grandes, ausencia de imagen/datos y textos en español. No se inventan contenidos, métricas ni estados de éxito.

## 10. Relación con el histórico Hearth

Fraunces, DM Sans, la voz cálida y la restricción de sombras se conservan como herencia. Los colores crema/terracota, la composición de los stickers y las clases visuales Hearth dejan de ser normativos. Los alias técnicos antiguos pueden coexistir temporalmente durante `US-022`…`US-026`, pero deben resolver a esta paleta y desaparecer cuando ya no tengan consumidores; `US-027` verifica que no queden valores Hearth activos.
