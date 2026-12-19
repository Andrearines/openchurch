# Funcionalidad F-05 — Blog y contenido editorial

- **Estado:** Completada — `US-011` y `US-012` **completadas el 2026-12-18**. `F-06` es la siguiente funcionalidad. Sin preguntas bloqueantes.
- **Objetivo:** Publicar artículos con flujo borrador → publicado, globales o por sede, con portada en RustFS.
- **Decisiones aplicadas:** `D-016` (ámbito global/por sede), `D-015` (rutas), `D-019` (Prisma), `D-020` (RustFS), `AuthorizationService` por ámbito.
- **Referencias Hearth aplicables:** `blog/code.html`, `crear_publicaci_n/code.html`, `editar_contenido/code.html`, `detalle_de_contenido/code.html`, `blog_sitio_p_blico/code.html`, `hearth_ekklesia_cms_design_system.md`.
- **Patrones comunes:** modelo Prisma `Post` con `sedeId String?` (`null` = global), `status: draft|published`, `slug` único por ámbito, `coverKey`/`coverMime`/`coverSize` (RustFS), repositorio con filtro obligatorio, casos de uso con permisos, Server Components para lectura pública.

---

## `US-011` — Crear, editar y publicar artículos del blog

> **Estado: ✅ Completada (2026-12-18).** Como editor autorizado, quiero redactar, editar y publicar artículos globales o de mi sede desde una sola lista, con portada en RustFS, para mantener informada a la comunidad. Uso inmediato: `/admin/blog`.

- **Referencias Hearth aplicables:** `docs/pantatallas/crear_publicaci_n/code.html`, `docs/pantatallas/editar_contenido/code.html`, `docs/pantatallas/blog/code.html`, `docs/pantatallas/hearth_ekklesia_cms_design_system.md`. Los títulos de los stickers son solo visuales: **no se copian como contenido real**.
- **Arquitectura / patrones (`D-041`):** feature-first + capas en `src/features/blog/{domain,data,application,presentation,actions}`. **Sí hace falta migración** (`prisma/migrations/<ts>_add_posts/migration.sql` + `prisma generate`): `enum PostStatus { draft published }` y `model Post` con `id`, `slug`, `title`, `excerpt`, `body String`, `coverKey/MIME/size`, `sedeId String?` (`null` = global), `authorId` (FK `User`), `status @default(draft)`, `publishedAt?`, timestamps e `@@index([sedeId,status])`. `@@unique([sedeId,slug])` más validación en repositorio para el ámbito global (PostgreSQL permite varios NULL). Reutiliza `editPosts` de `permission-matrix.ts` (**sin tocarlo**), `resolveScopeFromRequest()`/`scopeSedeId()` (`ActiveScope`), `FileStorageRepository` + `validateLogo`/`logoExtension` de `setup/domain/logo.ts` y `slugify` de `setup/domain/install-input.ts`, y `getCurrentUser()`/`can(user,'editPosts',scopeSedeId(scope))` en cada Server Action. El **cuerpo es texto plano**: párrafos separados por líneas vacías, una función pura `postParagraphs()` en dominio y React escapa el texto; sin Markdown, sin HTML y sin librería nueva (seguro contra XSS). Portada `posts/<uuid>.<ext>` en RustFS con compensación y borrado del objeto anterior; sin lógica de negocio en React.
- **Usabilidad al terminar:** `/admin/blog` (ruta estática que prevalece sobre el placeholder `[section]`) lista los artículos del ámbito activo con estado y enlaces a `/admin/blog/nuevo` y `/admin/blog/[id]/editar`; el formulario permite título, slug, resumen, cuerpo, portada y botón “Publicar”. No se crea `/admin/sedes/[slug]/blog`: el selector de sede de `US-007` cambia el ámbito del mismo listado.

- **Criterios de aceptación:**
  - **Dado** un usuario con `editPosts` en la sede A y ámbito activo A, **cuando** crea un artículo, **entonces** se guarda con `sedeId` de A, `status='draft'` y `authorId` del usuario; no aparece en público.
  - **Dado** el superadmin con ámbito Global, **cuando** crea un artículo, **entonces** `sedeId=null`; un usuario de seda no puede crear ni ver artículos globales.
  - **Dado** un editor de A con ámbito B manipulado, **cuando** invoca una Server Action, **entonces** `can(user,'editPosts',scopeSedeId(scope))` es `false`, recibe `Forbidden` y no hay escritura.
  - **Dado** un editor de A, **cuando** intenta editar por ID un artículo de B o global, **entonces** recibe `Forbidden` y no se modifica nada (filtro `sedeId` obligatorio en el repositorio).
  - **Dado** un slug duplicado en el mismo ámbito, **cuando** guarda, **entonces** se rechaza con mensaje en español; el mismo slug en distinta sede sí se permite.
  - **Dado** un borrador, **cuando** se publica, **entonces** `status='published'` y `publishedAt` se fijan; `US-012` lo mostrará en `/web` o `/web/[sede]` según su ámbito.
  - **Dado** una portada PNG/JPEG/WebP ≤ 2 MB, **cuando** guarda, **entonces** se sube a `posts/<uuid>.<ext>`, se guarda clave/MIME/size y se elimina la anterior; SVG/>2 MB se rechaza con `validateLogo`; fallo de BD elimina el objeto nuevo.
  - **Dado** el cuerpo con líneas vacías, **cuando** se guarda y se renderiza, **entonces** se convierte en párrafos escapados, sin interpretar HTML ni Markdown.
  - **Dado** la UI, **cuando** renderiza, **entonces** usa `input-field`/`button`/`badge`/`card` Hearth, borde `#DFD9D0`, foco `#2E4A70`, `150ms ease-out`, textos en español cálido y estados vacío/cargando/error/éxito.
  - **Dado** el proyecto, **cuando** corro test/lint/typecheck/build y `prisma validate`, **entonces** pasan sin tests omitidos ni dependencias nuevas.

- **Tareas:**
  - [x] `T-038`: Dominio y persistencia: tipos `Post`/`PostStatus`, `postParagraphs()`, migración Prisma + `prisma generate`, `PostRepository` con filtro obligatorio de `sedeId` y comprobación de slug por ámbito (incluido global).
  - [x] `T-039`: Casos de uso `createPost`/`updatePost`/`publishPost` con `can(user,'editPosts',scope)`, validación y portada/RustFS con compensación; mappers DTO ↔ dominio.
  - [x] `T-040`: Server Actions y UI: `/admin/blog` con lista por ámbito, `/admin/blog/nuevo` y `/admin/blog/[id]/editar` con editor y estados; `revalidatePath` del listado; sin tocar `nav-items.ts` (ya tiene “Blog”).
  - [x] `T-041`: Tests: aislamiento global/sede, `Forbidden`, slug duplicado por ámbito, publicación, portada inválida/compensación, cuerpo escapado y Hearth; suite + lint/typecheck/build + `prisma validate`.

- **Archivos permitidos/esperados:**
  - **Reutilizar sin modificar:** `src/features/auth/domain/{permission-matrix,session}.ts`, `get-current-user.ts`, `authorization-service.ts`, `src/features/shell/{domain/active-scope.ts,application/scope-resolver.ts}`, `src/features/storage/**`, `src/features/setup/domain/{logo,install-input}.ts`, `src/lib/db/prisma-client.ts`, `src/components/ui/**`, `src/features/site/**`, `src/features/sedes/**`, `src/app/(public)/web/**`, `src/proxy.ts`.
  - **Modificar (declarado, imprescindible):** `prisma/schema.prisma` (añadir `enum PostStatus` y `model Post`); `src/app/(admin)/admin/[section]/page.tsx` **solo si hace falta** retirar la entrada `blog` del placeholder (la ruta estática `/admin/blog` prevalece); `memory.md` y este doc. **No se tocan** `permission-matrix.ts`, `nav-items.ts`, `site/**`, `shell/**`, `proxy.ts`, `docs/features/006…009`.
  - **Nuevos:** `prisma/migrations/<ts>_add_posts/migration.sql`; `src/features/blog/{domain/post.ts,data/post-repository.ts,application/{create-post,update-post,publish-post}.ts,actions/post-actions.ts,presentation/{posts-panel,post-form}.tsx}`; `src/app/(admin)/admin/blog/{page.tsx,nuevo/page.tsx,[id]/editar/page.tsx}`; tests bajo `src/features/blog/**/__tests__/`.
  - **Sin dependencias nuevas.** Sin `git commit`.
- **Bitácora 2026-12-18:** entregada con migración `20261218000000_add_posts` (`prisma validate` OK, SQL contrastado con `prisma migrate diff`), repositorio con `where: { sedeId: scope }` y slug por ámbito, casos de uso con `can(user,'editPosts',scope)`, portada compensada y cuerpo plano con `postParagraphs()`; rutas `/admin/blog`, `/admin/blog/nuevo`, `/admin/blog/[id]/editar` con `params` async. 89 archivos / 300 tests; `lint`, `typecheck`, `build` y `prisma validate` en verde. Sin `git commit`.

- **Conexión con `US-012` y `F-06`…`F-09` (sin adelantarlas):** `US-012` consumirá `status='published'` y el mismo `PostRepository` con filtro por ámbito para `/web/blog` y `/web/[sede]/blog`, renderizando los párrafos de `postParagraphs()` y la portada desde `/api/assets/[...key]`. Las funcionalidades de prédicas, eventos, proyectos y donaciones no se implementan aquí; todas reutilizarán el mismo patrón `can + scope + FileStorageRepository`.

## `US-012` — Blog público global y por sede

> **Estado: ✅ Completada (2026-12-18).** Como visitante, quiero leer los artículos publicados de la iglesia o de una sede con su portada y cuerpo, sin sesión, para conocer noticias y reflexiones. Uso inmediato: `/web/blog` y `/web/<slug>/blog`.

- **Referencias Hearth aplicables:** `docs/pantatallas/blog_sitio_p_blico/code.html`, `docs/pantatallas/detalle_de_contenido/code.html`, `docs/pantatallas/hearth_ekklesia_cms_design_system.md`. Los títulos de los stickers son solo ejemplos visuales: **no se copian como contenido real**.
- **Arquitectura / patrones (`D-042`):** feature-first + capas. Nuevo **`PublicPostRepository` de solo lectura** en `src/features/blog/data` con `listPublished(scope: string | null)` y `findPublishedBySlug(slug, scope)`, ambos con `status: 'published'` en la cláusula `where` y `sedeId: scope` (`null` = global). Se crea uno nuevo en vez de reutilizar `PostRepository` porque el de admin incluye borradores y un filtro solo en la UI sería inseguro. Se reutilizan el tipo `Post`, `postParagraphs()` y `postCoverUrl()` de `src/features/blog/domain/post.ts`, y `PublicSiteRepository.findBySlug` para resolver el `sedeId` de `/web/[sede]`. Casos de uso `getPublishedPosts(scope)` y `getPublishedPost(slug, scope)` en `application`. **Sin migración** (`Post` ya existe con `status`/`publishedAt`), sin dependencias, `dynamic = 'force-dynamic'` porque el contenido cambia en runtime. `params` de Next 16 es una Promise: `params: Promise<{ sede: string }>` / `Promise<{ slug: string }>` y `await params` (API confirmada en Context7 en `US-009`). Sin lógica de negocio en React.
- **Estructura de rutas decidida:** `/web/blog` (global), `/web/blog/[slug]` (detalle global), `/web/[sede]/blog` (por sede), `/web/[sede]/blog/[slug]` (detalle por sede). Un slug de sede inexistente o un artículo no publicado/ajeno → `notFound()`. `SectionLinks` acepta un `blogHref?` opcional: si se pasa, la tarjeta “Blog” enlaza al listado y pierde la etiqueta “Próximamente”; las demás secciones siguen igual.

- **Criterios de aceptación:**
  - **Dado** artículos publicados globales y de la sede A, **cuando** visito `/web/blog`, **entonces** veo solo los globales; en `/web/sede-a/blog`, solo los de A, con título, resumen, fecha y portada.
  - **Dado** un borrador, **cuando** visito su detalle o el listado, **entonces** no aparece y su URL devuelve 404.
  - **Dado** un slug de artículo inexistente o de otra sede, **cuando** lo visito en una ruta, **entonces** `notFound()` sin filtrar contenido ajeno.
  - **Dado** un slug de sede inexistente, **cuando** visito `/web/<slug>/blog`, **entonces** 404.
  - **Dado** un detalle publicado, **cuando** lo abro, **entonces** muestra título Fraunces, párrafos reales de `postParagraphs()` en DM Sans (escapados, sin HTML), portada desde `/api/assets/[...key]` con `alt`, autor y fecha en español.
  - **Dado** un listado sin artículos publicados, **cuando** se muestra, **entonces** aparece un estado vacío cálido (“Todavía no hay artículos publicados”) sin inventar contenidos.
  - **Dado** `/web` o `/web/[sede]`, **cuando** se visitan, **entonces** la tarjeta “Blog” enlaza a su listado correspondiente; el resto de la página queda intacta.
  - **Dado** el sitio público, **cuando** se navega, **entonces** no hace falta sesión; Hearth estricto (`#FAF4EB`/`#FFFDF9`, borde `#DFD9D0`, radios 8/12, `150ms ease-out`), español cálido y sin sombras/blur.
  - **Dado** el proyecto, **cuando** corro test/lint/typecheck/build, **entonces** pasan sin tests omitidos ni dependencias nuevas.

- **Tareas:**
  - [x] `T-042`: Datos: `PublicPostRepository` con `listPublished`/`findPublishedBySlug` (filtro `status='published'` + `sedeId`), casos de uso `getPublishedPosts`/`getPublishedPost` y resolución de sede por slug vía `PublicSiteRepository`.
  - [x] `T-043`: Componentes Hearth `PostCard` y `PostDetail` con `postParagraphs()`/`postCoverUrl()`, estados vacíos y 404; modificar `SectionLinks` para aceptar `blogHref?` y pasarlo desde `/web/page.tsx` y `/web/[sede]/page.tsx` (únicos toques a `site/**`, declarados).
  - [x] `T-044`: Rutas `/web/blog`, `/web/blog/[slug]`, `/web/[sede]/blog`, `/web/[sede]/blog/[slug]` con `params` async y `notFound()`; tests de solo publicados, aislamiento global/sede, 404, portada/párrafos, enlace desde `SectionLinks`, ausencia de sesión y Hearth; suite + lint/typecheck/build.

- **Archivos permitidos/esperados:**
  - **Reutilizar sin modificar:** `src/features/blog/domain/post.ts`, `src/features/blog/data/post-repository.ts` (admin), `src/features/blog/application/**` y `actions/**`, `src/features/site/{domain/public-site.ts,data/public-site-repository.ts,application/get-public-site.ts}`, `src/components/ui/**`, `src/features/setup/**`, `src/features/auth/**`, `src/proxy.ts`, `prisma/schema.prisma` (**sin migración**), `src/app/api/assets/[...key]/route.ts`.
  - **Modificar (declarado, imprescindible):** `src/features/site/presentation/section-links.tsx` (prop opcional `blogHref`), `src/app/(public)/web/page.tsx` y `src/app/(public)/web/[sede]/page.tsx` (pasar el `blogHref`, sin cambiar nada más); `memory.md` y este doc. **No se tocan** `docs/features/006…009`, `shell/**`, `panel/**`.
  - **Nuevos:** `src/features/blog/data/public-post-repository.ts`, `src/features/blog/application/{get-published-posts,get-published-post}.ts`, `src/features/blog/presentation/{post-card,post-detail,posts-empty-state}.tsx`, `src/app/(public)/web/blog/{page.tsx,[slug]/page.tsx}`, `src/app/(public)/web/[sede]/blog/{page.tsx,[slug]/page.tsx}`; tests bajo `src/features/blog/**/__tests__/` y `src/app/(public)/web/**/__tests__/`.
  - **Sin dependencias ni migración.** Sin `git commit`.

- **Conexión con `F-06`…`F-09` (sin adelantarlas):** el mismo patrón (`Public*Repository` con filtro de estado/ámbito + componentes Hearth) se usará para prédicas (`F-06`), eventos (`F-07`), proyectos (`F-08`) y ofrendas por sede (`F-09`). Esta historia no implementa esas secciones y mantiene sus tarjetas como “Próximamente”.
- **Bitácora 2026-12-18 (`US-012`):** entregada con `PublicPostRepository` de solo lectura, filtro `status:'published'` en Prisma, casos de uso global/por sede, `PostCard`/`PostDetail`/`PostsEmptyState` y cuatro rutas públicas con `params` async y `notFound()`. `SectionLinks` acepta `blogHref`: Blog enlaza al listado y deja de decir “Próximamente”. Sin migración ni dependencias; `/web` y `/web/[sede]` intactos salvo el enlace. 98 archivos / 320 tests; `lint`, `typecheck` y `build` en verde con las cuatro rutas nuevas. Sin `git commit`.
