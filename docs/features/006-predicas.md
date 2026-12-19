# Funcionalidad F-06 — Prédicas con audio

- **Estado:** Completada — `US-013` y `US-014` **completadas el 2026-12-18**. `F-07` es la siguiente funcionalidad. Sin preguntas bloqueantes.
- **Objetivo:** Publicar prédicas con audio, metadatos y ámbito global o por sede, con reproductor público que hace streaming desde RustFS.
- **Decisiones aplicadas:** `D-016` (global/por sede), `D-019` (Prisma), `D-020` (binarios en RustFS), `D-026` (SDK S3 autorizado), `Q-012` (MP3/M4A/WAV/WebM, máx. 100 MB).
- **Referencias Hearth aplicables:** `pr_dicas/code.html`, `pr_dicas_sitio_p_blico/code.html`, `detalle_de_contenido/code.html`, `hearth_ekklesia_cms_design_system.md`.
- **Patrones comunes:** modelo Prisma `Sermon` con `sedeId String?`, `audioKey`/`audioMime`/`audioSizeBytes`, `status`; `FileStorageRepository` → RustFS; validación de MIME/tamaño en dominio; `/api/assets/[...key]` con soporte `Range` para streaming; `<audio controls>` nativo (sin dependencias nuevas).

---

## `US-013` — Crear prédicas y subir audio

> **Estado: ✅ Completada (2026-12-18).** Como editor autorizado, quiero registrar una prédica con audio, texto, fecha, pasaje, predicador y portada opcional, en ámbito global o por sede, para publicarla después en la web. Uso inmediato: `/admin/predicas`.

- **Referencias Hearth aplicables:** `docs/pantatallas/pr_dicas/code.html`, `docs/pantatallas/crear_publicaci_n/code.html`, `docs/pantatallas/hearth_ekklesia_cms_design_system.md`. Los títulos son solo ejemplos visuales: **no se copian como contenido real**.
- **Arquitectura / patrones (`D-043`):** feature-first + capas en `src/features/sermons/{domain,data,application,presentation,actions}`. **Sí hace falta migración**: `enum SermonStatus { draft published }` y `model Sermon` con `slug`, `title`, `summary`, `body` (texto plano con `sermonParagraphs()` como en `Post`), `audioKey/audioMime/audioSizeBytes`, `coverKey/coverMime/coverSize` opcional, `sedeId String?` (`null` = global), `authorId`, `preachedAt`, `passage`, `speaker`, `status @default(draft)`, `publishedAt?`, timestamps e `@@index([sedeId,status])`; slug único por ámbito con comprobación en repositorio para global. **Vía de subida**: un audio de hasta 100 MB **no puede viajar en una Server Action** (`next.config.ts` fija `experimental.serverActions.bodySizeLimit: '3mb'` por el fix 413 del logo; **no se toca**). La ruta `POST /api/uploads/audio` (multipart, `runtime='nodejs'`) valida sesión y `can(user,'editSermons',scope)` con `resolveScopeFromRequest()`, valida magic bytes + MIME + ≤ 100 MB, escribe en RustFS con `FileStorageRepository.put('sermons/<uuid>.<ext>', ...)` y devuelve `{ key, mime, size }`. La portada (≤ 2 MB) sigue por Server Action con `validateLogo`, igual que en `Post`. La Server Action de alta recibe la clave devuelta por la API y crea el registro; si falla la BD, elimina el objeto (compensación). Se reutilizan `getCurrentUser()`, `can`, `ActiveScope`, `FileStorageRepository`, `validateLogo`/`postParagraphs` como patrón, y `slugify`. **Validación real del audio**: función pura que lee los primeros 12 bytes y comprueba MP3 (`ID3` o sync `FF FB/F3/F2`), M4A (`ftyp` en 4..8), WAV (`RIFF` + `WAVE`) o WebM (`1A 45 DF A3`), y exige que coincida con la extensión/MIME permitida; sin librerías (rechaza ejecutables renombrados). Sin `@aws-sdk/s3-request-presigner` (sería dependencia nueva no autorizada). Sin lógica de negocio en React.
- **Usabilidad al terminar:** `/admin/predicas` (ruta estática que prevalece sobre el placeholder `[section]`) lista las prédicas del ámbito activo con estado; el formulario permite título, slug, resumen, cuerpo, pasaje, predicador, fecha, portada opcional y selección de audio; la subida del audio muestra progreso/nombre/tamaño y al guardar queda en borrador.

- **Criterios de aceptación:**
  - **Dado** un archivo MP3/M4A/WAV/WebM válido ≤ 100 MB, **cuando** se sube a `/api/uploads/audio`, **entonces** se guarda en RustFS bajo `sermons/` y la API devuelve `{key,mime,size}`; el formulario guarda la prédica con esa clave en BD.
  - **Dado** un ejecutable renombrado `.mp3`, un SVG o un MIME falso, **cuando** se sube, **entonces** la API lo rechaza (400) por magic bytes, sin escribir en RustFS; > 100 MB se rechaza antes de subir.
  - **Dado** un fallo de BD al crear la prédica, **cuando** ya se subió el audio, **entonces** la Server Action elimina el objeto de RustFS (compensación); si falla la portada, se elimina también su objeto.
  - **Dado** un usuario con `editSermons` en la sede A, **cuando** crea una prédica, **entonces** queda con `sedeId` de A; **cuando** invoca la API de subida o una Server Action con ámbito B, **entonces** recibe 403/`Forbidden` sin escritura.
  - **Dado** un usuario sin permiso, **cuando** llama directamente a `POST /api/uploads/audio`, **entonces** recibe 403 y no hay objeto en RustFS.
  - **Dado** un slug duplicado en el ámbito, **cuando** guarda, **entonces** se rechaza con mensaje en español; el mismo slug en otra sede sí se permite.
  - **Dado** una prédica creada, **cuando** está en borrador, **entonces** no aparece en la web pública (la consumirá `US-014` con `status='published'`).
  - **Dado** `next.config.ts`, **cuando** se inspecciona, **entonces** `bodySizeLimit` sigue en `'3mb'`; ningún audio de 100 MB pasa por Server Action.
  - **Dado** el formulario, **cuando** renderiza, **entonces** usa Hearth (`input-field`, `button`, `card`, foco `#2E4A70`, `150ms ease-out`), muestra nombre/tamaño del audio, ofrece `alt` para la portada y usa español cálido.
  - **Dado** el proyecto, **cuando** corro test/lint/typecheck/build y `prisma validate`, **entonces** pasan sin tests omitidos ni dependencias nuevas.

- **Tareas:**
  - [x] `T-045`: Dominio y persistencia: tipos `Sermon`/`SermonStatus`, `sermonParagraphs()`, validación de audio por magic bytes, migración Prisma + `prisma generate`, `SermonRepository` con filtro `sedeId` y slug por ámbito.
  - [x] `T-046`: `POST /api/uploads/audio` con autenticación, `can`, validación (MIME/magic bytes/tamaño) y `FileStorageRepository.put`; ampliar `SAFE_KEY` de `/api/assets/[...key]` a `^(logos|sermons)/[A-Za-z0-9._-]+$` para poder servir el objeto (declarado); tests con mocks del storage.
  - [x] `T-047`: Casos de uso `createSermon`/`updateSermon`/`publishSermon` con clave de audio ya subida, portada por Server Action con `validateLogo`, compensación y mappers; UI en `/admin/predicas` (`/nuevo`, `/[id]/editar`) con estados y `revalidatePath`.
  - [x] `T-048`: Tests: formatos/magic bytes, >100 MB, rechazo sin permiso y por sede, clave en BD, compensación, slug, publicación, `bodySizeLimit` intacto y Hearth; suite + lint/typecheck/build + `prisma validate`.

- **Archivos permitidos/esperados:**
  - **Reutilizar sin modificar:** `next.config.ts` (**sin tocar**), `src/features/auth/**`, `src/features/shell/**`, `src/features/storage/**`, `src/features/setup/domain/{logo,install-input}.ts`, `src/features/blog/domain/post.ts` (patrón), `src/lib/db/prisma-client.ts`, `src/components/ui/**`, `src/features/site/**`, `src/app/(public)/web/**`, `src/proxy.ts`, `src/app/api/assets/[...key]/route.ts` (salvo la única extensión de `SAFE_KEY` declarada).
  - **Modificar (declarado, imprescindible):** `prisma/schema.prisma` (+ enum/model `Sermon`); `src/app/api/assets/[...key]/route.ts` (solo `SAFE_KEY` para `sermons/`); `src/app/(admin)/admin/[section]/page.tsx` **solo si hace falta** retirar `predicas` del placeholder; `memory.md` y este doc. **No se tocan** `permission-matrix.ts` (`editSermons` ya existe), `nav-items.ts`, `site/**`, `docs/features/007…009`.
  - **Nuevos:** `prisma/migrations/<ts>_add_sermons/migration.sql`; `src/features/sermons/{domain/sermon.ts,data/sermon-repository.ts,application/{create-sermon,update-sermon,publish-sermon}.ts,actions/sermon-actions.ts,presentation/{sermons-panel,sermon-form}.tsx}`; `src/app/api/uploads/audio/route.ts`; `src/app/(admin)/admin/predicas/{page.tsx,nuevo/page.tsx,[id]/editar/page.tsx}`; tests bajo `src/features/sermons/**/__tests__/` y `src/app/api/uploads/audio/**/__tests__/`.
  - **Sin dependencias nuevas.** Sin `git commit`.

- **Conexión con `US-014` y `F-07`…`F-09` (sin adelantarlas):** `US-014` consumirá solo `status='published'` con un `PublicSermonRepository` y reproducirá con `<audio controls>` apoyado en el `Range` ya existente de `/api/assets/[...key]`; eventos, proyectos y donaciones no se implementan aquí.

## `US-014` — Reproductor público de prédicas

> **Estado: ✅ Completada (2026-12-18).** Como visitante, quiero escuchar las prédicas publicadas de la iglesia o de una sede y leer su texto, pasaje y predicador, sin sesión. Uso inmediato: `/web/predicas` y `/web/<slug>/predicas`.

- **Referencias Hearth aplicables:** `docs/pantatallas/pr_dicas_sitio_p_blico/code.html`, `docs/pantatallas/detalle_de_contenido/code.html`, `docs/pantatallas/hearth_ekklesia_cms_design_system.md`. Los títulos de los stickers son solo ejemplos visuales: **no se copian como contenido real**.
- **Arquitectura / patrones (`D-044`):** mismo patrón que `D-042` para el blog. Nuevo **`PublicSermonRepository` de solo lectura** con `listPublished(scope: string | null)` y `findPublishedBySlug(slug, scope)`, filtrando `status: 'published'` y `sedeId: scope` **en Prisma** (el repositorio de admin incluye borradores); se devuelve también `authorName` con un `select` como en `PublicPostRepository`. Casos de uso `getPublishedSermons(scope)` y `getPublishedSermon(slug, scope)`, con resolución de sede por slug vía `PublicSiteRepository.findBySlug`. Se reutilizan `sermonParagraphs()`, `sermonAudioUrl()` y `sermonCoverUrl()` de `src/features/sermons/domain/sermon.ts`, y el `Range` ya implementado en `/api/assets/[...key]` (`SAFE_KEY` ya incluye `sermons/`). Reproductor nativo `<audio controls preload="none" src={sermonAudioUrl(sermon)} />`: **no descarga 100 MB al abrir la página**; el servidor sirve rangos bajo demanda. **Sin migración ni dependencias**, `dynamic='force-dynamic'`, `params` de Next 16 como Promise (`Promise<{ sede: string }>` / `Promise<{ slug: string }>`) con `await`, y `notFound()`. Sin lógica de negocio en React.
- **Estructura de rutas:** `/web/predicas`, `/web/predicas/[slug]`, `/web/[sede]/predicas`, `/web/[sede]/predicas/[slug]`. `SectionLinks` acepta `sermonHref?` (además de `blogHref?`): la tarjeta “Prédicas” enlaza al listado correspondiente y deja de decir “Próximamente”; Eventos y Proyectos siguen igual.

- **Criterios de aceptación:**
  - **Dado** prédicas publicadas globales y de la sede A, **cuando** visito `/web/predicas`, **entonces** veo solo las globales; en `/web/sede-a/predicas`, solo las de A, con título, fecha, pasaje, predicador y portada.
  - **Dado** una prédica en borrador, **cuando** visito su detalle o el listado, **entonces** no aparece y su URL devuelve 404.
  - **Dado** un slug de prédica inexistente o de otra sede, o un slug de sede inexistente, **cuando** lo visito, **entonces** `notFound()` sin filtrar contenido ajeno.
  - **Dado** el detalle, **cuando** se renderiza, **entonces** el `<audio>` tiene `src={sermonAudioUrl(sermon)}` (`/api/assets/sermons/...`), `controls` y `preload="none"`; la petición inicial no descarga el archivo completo y el servidor responde `Range`/`Accept-Ranges`.
  - **Dado** el detalle, **cuando** lo leo, **entonces** muestra pasaje, predicador y `preachedAt` con formato español, párrafos de `sermonParagraphs()` escapados y portada con `alt` (o placeholder Hearth si no hay).
  - **Dado** un listado sin publicadas, **cuando** se muestra, **entonces** aparece un estado vacío cálido (“Todavía no hay prédicas publicadas”) sin inventar títulos ni audios.
  - **Dado** `/web` o `/web/[sede]`, **cuando** se visitan, **entonces** la tarjeta “Prédicas” enlaza al listado; el resto de la página sigue intacto (incluido el enlace al blog de `US-012`).
  - **Dado** el sitio público, **cuando** se navega, **entonces** no hace falta sesión; Hearth estricto, español cálido, sin sombras ni blur, y nunca se expone la clave interna del bucket.
  - **Dado** el proyecto, **cuando** corro test/lint/typecheck/build, **entonces** pasan sin tests omitidos ni dependencias nuevas.

- **Tareas:**
  - [x] `T-049`: Datos: `PublicSermonRepository` con `listPublished`/`findPublishedBySlug`, casos de uso y resolución de sede por slug.
  - [x] `T-050`: Componentes Hearth `SermonCard`, `SermonDetail` (con `<audio controls preload="none">`) y `SermonsEmptyState`; modificar `SectionLinks` para aceptar `sermonHref?` y pasarlo desde `/web/page.tsx` y `/web/[sede]/page.tsx` (únicos toques a `site/**`, declarados).
  - [x] `T-051`: Rutas `/web/predicas`, `/web/predicas/[slug]`, `/web/[sede]/predicas`, `/web/[sede]/predicas/[slug]` con `params` async y `notFound()`; tests de solo publicados, aislamiento, 404, `src`/`preload`, portada/párrafos, enlace desde `SectionLinks`, sin sesión y Hearth; suite + lint/typecheck/build.

- **Archivos permitidos/esperados:**
  - **Reutilizar sin modificar:** `src/features/sermons/domain/sermon.ts`, `src/features/sermons/data/sermon-repository.ts` (admin), `src/features/sermons/application/**`, `actions/**`, `src/features/blog/{data/public-post-repository.ts,presentation/*}` (patrón), `src/features/site/{domain,data,application}/**`, `src/components/ui/**`, `src/app/api/assets/[...key]/route.ts`, `src/features/auth/**`, `src/proxy.ts`, `prisma/schema.prisma` (**sin migración**).
  - **Modificar (declarado, imprescindible):** `src/features/site/presentation/section-links.tsx` (prop opcional `sermonHref?`), `src/app/(public)/web/page.tsx` y `src/app/(public)/web/[sede]/page.tsx` (pasar el href), `memory.md` y este doc. **No se tocan** `docs/features/007…009`, `shell/**`, `panel/**`, `next.config.ts`.
  - **Nuevos:** `src/features/sermons/data/public-sermon-repository.ts`, `src/features/sermons/application/{get-published-sermons,get-published-sermon}.ts`, `src/features/sermons/presentation/{sermon-card,sermon-detail,sermons-empty-state}.tsx`, `src/app/(public)/web/predicas/{page.tsx,[slug]/page.tsx}`, `src/app/(public)/web/[sede]/predicas/{page.tsx,[slug]/page.tsx}`; tests bajo `src/features/sermons/**/__tests__/` y `src/app/(public)/web/**/__tests__/`.
  - **Sin dependencias ni migración.** Sin `git commit`.

- **Conexión con `F-07`…`F-09` (sin adelantarlas):** el mismo patrón (`Public*Repository` + `force-dynamic` + `SectionLinks` con href opcional) se usará para eventos (`F-07`), proyectos (`F-08`) y ofrendas por sede (`F-09`). Estas secciones siguen como “Próximamente” en el sitio público.
- **Bitácora 2026-12-18 (`US-014`):** entregada con `PublicSermonRepository` de solo lectura (`status:'published'` + `sedeId` en Prisma), casos de uso globales/por sede, `SermonCard`/`SermonDetail`/`SermonsEmptyState` con `<audio controls preload="none">` servido por el `Range` ya existente, y cuatro rutas `/web/predicas...` con `params` async y `notFound()`. `SectionLinks` acepta `sermonHref`. Sin migración ni dependencias; `/api/assets` y `next.config.ts` intactos. 118 archivos / 379 tests; `lint`, `typecheck` y `build` en verde. Sin `git commit`.
