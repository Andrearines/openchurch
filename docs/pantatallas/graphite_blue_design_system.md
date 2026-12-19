---
name: "Gris oscuro + azul — dark-first y fotográfico"
description: "Sistema visual vigente de OpenChurch: superficies grafito, azul accesible, tema oscuro inicial y claro frío, fotografía editable, Lucide, nav bars, carruseles y movimiento reducible."
status: "Vigente desde D-059 (2026-12-19); supersede D-052 y D-055"
---

# Gris oscuro + azul — dark-first y fotográfico

## 1. Propósito y alcance

Sistema visual normativo para **OpenChurch** (`D-004`) dentro de `F-10`. Sustituye **Azul de Adviento** (`D-052`) y la regla de sitio público sin imágenes (`D-055`) porque el usuario rechazó esa base después de la primera entrega de `US-022`.

`advent_blue_editorial_design_system.md`, `hearth_ekklesia_cms_design_system.md` y los `code.html` anteriores quedan como archivo histórico, no como regla activa.

La dirección combina superficies grafito, azul, hairlines y fotografía real. Las imágenes aportan identidad, pero nunca sustituyen nombres, fechas, textos, estados ni acciones. No se añaden fotografías estáticas de relleno: el sitio consume imágenes editables o muestra un placeholder honesto.

## 2. Principios

1. **Oscuro primero, no oscuro único.** El tema oscuro es el inicial sin preferencia explícita; el claro conserva la misma arquitectura con papel frío y azul profundo.
2. **Fotografía con propósito.** Hero y secciones muestran imágenes elegidas por la iglesia. Cada imagen tiene alt editable, marco consistente y placeholder cuando falta.
3. **Capas por tono.** Lienzo, superficie y superficie-2 se distinguen por color y hairlines de 1 px; sin sombras pesadas, cristal ni `backdrop-blur`.
4. **Azul accesible.** El azul de acento no se usa donde falle contraste; enlaces, foco y acciones emplean variantes verificadas.
5. **Iconos + significado.** Lucide aporta un lenguaje común; los iconos no reemplazan labels esenciales ni nombres accesibles.
6. **Navegación orientadora.** Nav bar pública y admin, sidebar admin y estados activos proceden de rutas reales y fuentes compartidas.
7. **Movimiento controlado.** Solo comunica cambio, dirección o continuidad. Los carruseles son pausables y no fuerzan autoplay bajo reduced motion.
8. **Accesibilidad verificable.** Texto normal ≥4.5:1, foco visible, objetivos ≥44 × 44 px, teclado y `prefers-reduced-motion`.
9. **Marca conservada.** La interfaz se llama OpenChurch; “Ekklesia CMS” no reaparece como marca.

## 3. Paleta

Los valores son la base aprobada para `US-022`. Cualquier ajuste posterior debe mantener o mejorar los pares de contraste y registrarse con evidencia; no se cambia un token para salvar una pantalla aislada.

### 3.1 Tema oscuro — inicial y primario

| Token | Valor | Uso |
|---|---:|---|
| `background` | `#1F2429` | Lienzo general |
| `surface` | `#2A3037` | Tarjetas, formularios, diálogos y marcos |
| `surface-2` | `#343B43` | Controles, inset y superficies anidadas |
| `line` | `#3A424B` | Hairlines y marco multimedia |
| `ink` | `#F2F5F8` | Texto principal |
| `ink-2` | `#AAB4BF` | Metadatos y texto secundario |
| `accent` | `#3D7BE0` | Acento gráfico de marca, con usos restringidos |
| `primary` | `#77A9E8` | Enlaces, foco, selección y acción primaria accesible |
| `primary-hover` | `#9CC3EF` | Variante interactiva accesible (hover/foco); alias `inverse` |
| `on-primary` | `#1F2429` | Texto/icono sobre `primary` y sobre `primary-hover` |
| `primary-soft` | `#243B52` | Selección y énfasis azul con `primary` |
| `success` | `#69C5A2` | Éxito acompañado de texto/icono |
| `warning` | `#E2B45E` | Advertencia acompañada de texto/icono |
| `danger` | `#F09A9A` | Error o acción destructiva |
| `scrim` | `#11161B` | Overlay con opacidad, sin blur |
| `media-frame` | `#2A3037` | Fondo fijo de imagen/placeholder |
| `media-line` | `#3A424B` | Borde fijo del marco multimedia |

### 3.2 Tema claro — papel frío y azul profundo

| Token | Valor | Uso |
|---|---:|---|
| `background` | `#EEF2F6` | Lienzo frío |
| `surface` | `#F8FAFC` | Lectura, formularios y tarjetas |
| `surface-2` | `#E3E9F0` | Inset y controles |
| `line` | `#C5D0DC` | Hairlines |
| `ink` | `#17202A` | Texto principal |
| `ink-2` | `#4B5968` | Texto secundario |
| `accent` | `#3D7BE0` | Acento gráfico, no sustituto del azul interactivo |
| `primary` | `#245FA8` | Enlaces, foco y botones |
| `primary-hover` | `#1B4F8C` | Azul profundo de hover; alias `inverse` |
| `on-primary` | `#FFFFFF` | Texto/icono sobre `primary` y sobre `primary-hover` |
| `primary-soft` | `#D8E6F6` | Selección y énfasis |
| `success` | `#1D6A50` | Éxito textual/indicador |
| `warning` | `#8A5B12` | Advertencia textual/indicador |
| `danger` | `#B23B3B` | Error/destructivo |
| `scrim` | `#11161B` | Overlay |
| `media-frame` | `#2A3037` | **Permanece grafito también en claro** |
| `media-line` | `#3A424B` | Borde fijo del marco multimedia |

### 3.3 Pares permitidos y contraste de referencia

Ratios **verificados sobre los tokens finales** por `src/components/ui/__tests__/design-tokens.test.ts` en `US-022` (2026-12-19): se calcula la luminancia relativa de cada par y se exige ≥4.5:1. Los alias `on-*`/`*-ink`/`inverse` se comprueban contra sus fondos reales.

| Par | Ratio aproximado | Regla |
|---|---:|---|
| Oscuro: `ink` / `background` | 14.29:1 | Texto principal |
| Oscuro: `ink` / `surface` | 12.17:1 | Texto principal |
| Oscuro: `ink-2` / `background` | 7.44:1 | Secundario |
| Oscuro: `ink-2` / `surface` | 6.34:1 | Secundario y placeholder |
| Oscuro: `ink-2` / `surface-2` | 5.39:1 | Secundario en controles |
| Oscuro: `primary` / `background` | 6.42:1 | Enlaces/foco |
| Oscuro: `primary` / `surface` | 5.47:1 | Enlaces |
| Oscuro: `primary` / `surface-2` | 4.66:1 | Enlaces/selección |
| Oscuro: `background` / `primary` | 6.42:1 | Botón primario |
| Oscuro: `primary` / `primary-soft` | 4.73:1 | Selección |
| Claro: `ink` / `background` | 14.62:1 | Texto principal |
| Claro: `ink` / `surface` | 15.72:1 | Texto principal |
| Claro: `ink-2` / `background` | 6.38:1 | Secundario |
| Claro: `ink-2` / `surface` | 6.85:1 | Secundario |
| Claro: `primary` / `background` | 5.70:1 | Enlaces |
| Claro: `primary` / `surface` | 6.12:1 | Enlaces/botón con inverso |
| Claro: blanco / `primary` | 6.41:1 | Botón primario |
| Claro: `primary` / `primary-soft` | 5.06:1 | Selección |
| Claro: `success`, `warning`, `danger` / `surface` | ≥5.60:1 | Estado + texto/icono |

**Restricción del acento `#3D7BE0`:** con blanco alcanza solo **4.11:1**; sobre `background` oscuro, **3.80:1**, y sobre `surface`, **3.24:1**. Por tanto:

- no se usa para texto normal, enlaces pequeños ni botón con texto blanco/oscuro;
- puede actuar como acento gráfico, marca o selección no textual cuando el significado tenga otra señal;
- como única frontera no textual exige ≥3:1 con el adyacente: no es válido como foco/borde único sobre `surface-2`;
- interacción oscura usa `primary #77A9E8` (y `primary-hover #9CC3EF`); interacción clara usa `primary #245FA8` (y `primary-hover #1B4F8C`).
- el badge heredado `bg-accent/15 dark:text-accent` no puede usar el acento como texto: un puente de contraste en `globals.css` resuelve ese texto a `--color-primary` solo en oscuro, verificable en el CSS compilado y en `design-tokens.test.ts`. Los alias `secondary`/`inverse` resuelven a las variantes accesibles, no al acento.

Las hairlines decorativas no sustituyen el contorno/foco de controles. Ningún estado depende solo del color.

## 4. Tipografía y datos

Se conserva la infraestructura tipográfica ya instalada; el rechazo de `D-052` cambia la base cromática/compositiva, no exige otra descarga de fuentes.

- **Display/headline:** Fraunces 500–600, `text-wrap: balance`; se usa con moderación junto a fotografía, no como única identidad.
- **UI/lectura:** DM Sans, cuerpo normal 16 px; lectura larga `max-w-[65ch]`.
- **Datos:** `tabular-nums` para moneda, fechas, horas, progreso, posición de slides y números de cuenta.
- **Escala:** se conservan `display-hero`, `display-lg`, `headline-lg/md`, `title-lg/md`, `body-lg/md/sm` y `label` con `clamp()` donde ya existe.
- El texto nunca depende del contraste imprevisible de una foto: se coloca fuera de la imagen o sobre una superficie opaca que cumpla los pares anteriores.

## 5. Espacio, forma, iconos y profundidad

- Ritmo 4/8 px; radios 8 px en controles, 12 px en tarjetas/marcos; píldora solo badges/avatares.
- Hairline 1 px; profundidad por `background → surface → surface-2`, sin sombras pesadas.
- Foco visible ≥2 px con `primary`; targets ≥44 × 44 px.
- **`lucide-react`:** imports por nombre desde `lucide-react`, tamaño consistente mediante props/`className`, trazo común y tree-shaking. No otra librería de iconos.
- **Marca:** `Church` cuando no hay logo; un logo subido por el usuario conserva prioridad. Nunca una «O» como sustituto.
- **Personas:** componente `UserAvatar` con `UserRound`; nombre/correo/rol siguen visibles. Variantes por rol solo si aportan significado y mantienen label textual; no iniciales.
- **Sedes:** icono Lucide coherente en lugar de «S».
- **Navegación/acciones:** set común para Panel, Usuarios, Sedes, Blog, Prédicas, Eventos, Proyectos, Cuentas, Donaciones, Personalizar, tema, cierre, copiado y logout.
- Iconos decorativos `aria-hidden="true"`; icon-only requiere nombre accesible y tooltip/título cuando ayude, nunca como sustituto del label accesible.

## 6. Tema claro/oscuro

- Tailwind conserva `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *))`.
- Sin preferencia explícita guardada, el script inline estático fija **oscuro** (`@theme` ya declara la paleta oscura y `:root` fija `color-scheme: dark`). El script no consulta `prefers-color-scheme` ni `matchMedia`. Esto precisa la contradicción de `D-059` con el arranque por sistema de `D-054`; el resto de `D-054` sigue vigente.
- Una elección explícita clara u oscura se conserva en `localStorage` bajo `openchurch-theme`, sin cuenta ni BD, y prevalece al recargar.
- Script estático antes del primer pintado, `color-scheme`, `suppressHydrationWarning` en `<html>` y evento `openchurch-theme-change` para sincronizar islas.
- Durante el flip: `[data-theme-switching] * { transition: none !important }`, retirado inmediatamente después.
- `ThemeToggle` permanece disponible en admin y header/nav pública; no se usa `next-themes`.

## 7. Imágenes editables y marcos

- `/admin/personalizar` gestiona seis galerías globales: **hero, prédicas, eventos, blog, proyectos y ofrendar**.
- Son compartidas por `/web` y `/web/[sede]`; no hay galerías por sede en este alcance.
- Cada slot admite múltiples imágenes ordenables, alt editable y borrado. La primera imagen ordenada es la portada estática en `US-025`; los carruseles llegan en `US-026`.
- Binarios en RustFS bajo `site/`; PostgreSQL guarda `objectKey`, MIME, tamaño, slot, alt y orden. Sin `data/uploads/` ni `BYTEA`.
- Formatos PNG/JPEG/WebP, ≤2 MB por imagen y un archivo por Server Action. Estas galerías se tratan como contenido significativo: alt no vacío y específico. Los iconos de placeholder sí son decorativos cuando el texto adyacente ya explica el estado.
- Marco fijo `media-frame #2A3037` + `media-line #3A424B` en ambos temas. Placeholder con `Image`/`ImageOff` de Lucide y texto `ink #F2F5F8` o `ink-2 #AAB4BF` según jerarquía.
- **Precisión verificada en `US-025` (2026-12-19, `D-065`):** `globals.css` quedó fuera del alcance de la historia y `@theme` no declara aún los alias `media-frame`/`media-line`, por lo que el marco usa valores arbitrarios de Tailwind `bg-[#2A3037]`/`border-[#3A424B]` con texto fijo `#F2F5F8`/`#AAB4BF`: el grafito no cambia al alternar tema y el contraste se mantiene. La portada es la primera imagen ordenada, sin carruseles todavía; los carruseles de `D-063` llegan en `US-026` y reutilizarán este mismo marco.
- `object-fit: cover` solo cuando el recorte no destruye el significado; el admin debe advertir el encuadre. No se afirma crop inteligente ni procesamiento no implementado.
- Portadas de posts/prédicas/eventos/proyectos ya existentes se conservan; las galerías globales no borran ni sustituyen esos campos.

## 8. Nav bars y responsive

### Sitio público

- Nav bar horizontal con Inicio, Prédicas, Eventos, Blog, Proyectos, Sedes y Ofrendar según rutas disponibles; marca y toggle siempre accesibles.
- Estado activo por ruta real; en móvil, disparador con nombre/estado y menú/drawer con foco, Escape y retorno.
- Puede ser sticky mediante superficie opaca + hairline; nunca necesita `backdrop-blur`.

### Admin

- Nav bar horizontal adicional al sidebar lateral. Ambos consumen `NAV_ITEMS` y el mismo cálculo de activo; no mantienen listas divergentes.
- Sidebar persistente en escritorio; drawer en móvil; ScopePicker y menú de usuario conservan permisos/ámbito.
- Skip link a `<main>` y breadcrumbs reales. Ningún icono sustituye labels esenciales de navegación.

### Viewports

- **320 px:** una columna, nav/drawer, marcos completos sin overflow, controles apilados cuando sea necesario.
- **768 px:** dos columnas solo si mejoran lectura; carrusel y copy no se comprimen hasta perder legibilidad.
- **1440 px:** sidebar admin persistente y contenido con ancho deliberado; fotografía protagonista sin estirar texto a toda la pantalla.

## 9. Carruseles accesibles

Se implementan en hero, eventos y prédicas con las galerías globales; blog/proyectos/ofrendar pueden usar marco estático. No se añade una librería de carrusel.

- Componente controlado con índice + dirección, botones anterior/siguiente, indicadores y posición textual (“2 de 5”).
- `AnimatePresence` direccional solo transform/opacity. Con una imagen no hay controles vacíos; con cero, placeholder.
- Teclado: flechas solo cuando el carrusel o sus controles tienen foco; no listener global que secuestre navegación/lectura.
- Región con nombre y `aria-roledescription="carrusel"`; slides con alt/leyenda y posición. Los cambios manuales se anuncian sin convertir autoplay en ruido de lector de pantalla.
- Autoplay opcional solo con más de una imagen y sin reduced motion; se pausa en hover, foco dentro y mediante control visible Pausa/Reanudar.
- `prefers-reduced-motion: reduce`: no autoplay ni desplazamiento; cambio manual inmediato/opacidad y acceso a todas las imágenes.
- Gestos, si se añaden, son una alternativa: botones y teclado siempre permanecen.

## 10. Movimiento y feedback

- Provider con `<MotionConfig reducedMotion="user">`; ramas personalizadas usan `useReducedMotion()`.
- Proxies animados RSC desde `motion/react-client`; `MotionConfig`, `AnimatePresence` y `useReducedMotion` desde `motion/react` dentro de islas cliente (`D-058`, `motion@12.23.24`). No imports directos de `framer-motion`.
- Solo transform/opacity; color/opacidad para feedback. Prohibidos `transition: all`, animar `width`, `height`, `top`, `left`, reveals continuos y autoplay bajo reduced motion.
- Acciones frecuentes instantáneas; salidas 100–150 ms; press `scale(0.97)` solo sin reduced motion y `touch-action: manipulation`.
- `AnimatePresence mode="wait"` para wizard y `popLayout` para salidas de lista; `layoutId` para continuidad; drawer con `drag="x"` + `dragElastic` solo sin reduced motion.
- Confirmación en el control de origen; toast solo sin origen visible. Copiar nunca anuncia éxito si Clipboard falla.

## 11. Lenguaje de componentes

- **Button/IconButton:** primary/secondary/ghost/danger, estados hover/focus/pressed/disabled/pending e iconos Lucide cuando aporten reconocimiento.
- **InputField/PasswordField:** label persistente, hint/error asociados, valores conservados e icono de reveal con estado.
- **Card/Badge/PageHeader:** jerarquía sobria, sin tarjetas anidadas ni badges decorativos.
- **Dialog/Drawer:** nombre, focus trap, Escape, retorno de foco y cierre `X` de Lucide.
- **Toaster/CopyButton:** feedback honesto, región viva adecuada y cierre/estado con Lucide.
- **EmptyState/Skeleton/Progress:** geometría y estado reales; nunca datos/progreso ficticios.
- **MediaFrame:** imagen o placeholder, alt, encuadre y marco grafito consistente.
- **ImageCarousel:** comportamiento de la sección 9; no controles falsos ni autoplay incontrolable.
- **UserAvatar:** `UserRound`, tamaño consistente, decorativo cuando el nombre adyacente ya identifica a la persona.

## 12. Histórico y retiro de alias

Azul de Adviento y Hearth no imponen colores, composición ni componentes. Los alias técnicos antiguos solo pueden coexistir mientras tengan consumidores durante la migración; deben resolver a esta paleta. `US-027` migra los consumidores admin restantes y `US-028` retira puentes/alias sin consumidores, verificando que no queden valores Azul/Hearth activos.
