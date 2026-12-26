# F-21 — Personalización independiente por sede y Global

- **Estado:** **Implementada el 2026-12-26 — `US-057` pendiente de revisión (`T-235`…`T-240` completadas; no aprobada por el implementador).** Compuertas reales en verde; detalle en «Verificación real de `US-057`».
- **Numeración comprobada:** último `US` usado `US-056` (`docs/features/020-carrusel-flechas-autoplay-30s.md`, planificada en esta misma ronda); última tarea usada allí `T-234`; `US-057` usa `T-235`…`T-240`. Última decisión usada `D-112`; se registra `D-113`. Último archivo de feature `020`; este es `021`. Supuestos nuevos: `Q-027`, `Q-028`, `Q-029`.
- **Objetivo:** que **cada sede** y el **Global** tengan personalización independiente del sitio público: imágenes propias y textos propios (nombre visible, contacto, teléfono) por sede, con respaldo en lo global cuando la sede no haya definido algo; y que el **logo** siga siendo **solo global** y solo lo pueda cambiar el superadministrador. Un `ADMIN` o `PASTOR` de sede solo puede personalizar **su sede** (nunca otra ni Global, nunca el logo); el superadministrador ve **Global + todas las sedes** y puede editar cualquiera, incluido el logo en Global. Si una sede no tiene imágenes propias de una galería, se muestra la galería global de ese slot (lo que ya sale hoy).
- **Alcance:** schema Prisma + migración nueva, `src/features/site/**` (dominio, datos, aplicación, acciones, presentación), `src/features/auth/domain/permission-matrix.ts`, `src/app/(admin)/admin/personalizar/page.tsx`, `src/app/(public)/web/layout.tsx` y páginas públicas `/web/[sede]/**` que leen galerías/textos, `src/features/sedes/data/sede-repository.ts` (conteo de la nueva dependencia al borrar sedes), sus tests de contrato, este documento y `memory.md`. **Sin dependencias nuevas, sin tocar `revalidate-cms.ts`, `proxy.ts`, `scope-resolver.ts`, `scope-picker.tsx`, `src/features/sedes/presentation/**`, `setup/**` ni Docker.** `F-LEGAL` permanece último y no bloquea.

## Diagnóstico (solo lectura, 2026-12-26)

- **Schema actual (`prisma/schema.prisma`, migraciones hasta `20261219000001_add_site_images`):**
  - `SiteImage` tiene `settingsId String` → `ChurchSettings` (`onDelete: Cascade`), `slot`, `objectKey`, `mime`, `size`, `alt`, `position`, timestamps e índice `@@index([settingsId, slot, position])`. **No tiene `sedeId`.**
  - `ChurchSettings` tiene `name`, `contactEmail`, `phone`, `currency`, `timezone`, `logoKey/logoMime/logoSize` (logo global).
  - `Sede` tiene `name`, `slug`, `location`, `city`, `address`, `pastorName`, `pastorEmail`, `logoKey/logoMime/logoSize`, `isMain` y relaciones con usuarios, invitaciones, posts, sermons, events, projects, accounts, donations. **No tiene textos de sitio ni `siteImages`.**
  - Nota de honestidad: `memory.md` contiene decisiones históricas `D-071`/`D-073` (F-12) que mencionaban `manageSettings` para ADMIN/PASTOR y `SiteImage.sedeId`, pero ni `docs/features/012-personalizacion-avanzada.md` ni esos cambios existen en el árbol actual (`D-107` ya documentó su ausencia); esta historia los implementa de nuevo desde el estado real verificado.
- **Permisos actuales (`src/features/auth/domain/permission-matrix.ts`, `authorization-service.ts`):**
  - `manageSettings` **no** está en `ROLE_ACTIONS.ADMIN`, `PASTOR` ni `VIEWER`; solo lo concede el superadmin (que siempre devuelve `true`). `AuthorizationService.can(user, action, scope)` exige `scope !== null`, `user.sedeId !== null` y `user.sedeId === scope` para no superadmin.
  - `manageSedes` sigue siendo exclusivo del superadmin (alta/edición/borrado de sedes y logo de sede en `/admin/sedes`).
  - `tests`: `permission-matrix.test.ts` afirma «manageSettings es exclusivo del superadmin» y `authorization-service.test.ts` afirma que `sedeAdmin` no puede `manageSettings` ni en `'sede-1'`; deben actualizarse honestamente al nuevo contrato.
- **Ámbito activo:** `resolveScopeFromRequest()` (`src/features/shell/application/scope-resolver.ts`) ya devuelve `allowed`: superadmin (`can(viewSedeReports, null)`) = `Global` + todas las sedes; usuario de sede = **solo su sede** (sin `Global`). `setActiveScopeAction` valida y persiste la cookie `openchurch_scope`; `ScopePicker` se oculta si solo hay un ámbito (usuario de sede). **No hace falta tocar `shell/**`.**
- **`/admin/personalizar` actual (`src/app/(admin)/admin/personalizar/page.tsx`):** exige `can(user,'manageSettings', null)` (solo superadmin) y siempre edita lo global (`PrismaSiteSettingsRepository().find()` + `PrismaSiteImageRepository().list()`); no usa ámbito activo. La UI (`SiteSettingsForm` + `SiteImagesManager`) incluye logo, moneda, zona horaria y describe las galerías como «globales compartidas por el sitio general y por cada sede».
- **Acciones y casos de uso actuales de `site`:**
  - `site-image-actions.ts` y `site-settings-action.ts` autorizan `can(user,'manageSettings', null)` y no reciben ámbito; los casos de uso `uploadSiteImage`, `updateSiteImage`, `deleteSiteImage`, `reorderSiteImages`, `updateSiteSettings` repiten `can(user,'manageSettings', null)`.
  - `PrismaSiteImageRepository` no filtra por sede: `findSettingsId`, `list`, `listBySlot`, `findById`, `create`, `updateAlt`, `reorder`, `delete`.
  - `site-settings-action.ts` y `site-image-actions.ts` ya tienen la frontera `mutate` + helper de revalidación de `US-053` (`D-108`): revalidan `revalidateCmsLayouts()` (admin → público) solo tras `ok` y devuelven error en español si falla la revalidación. **Se conserva intacto ese contrato**; no se toca `revalidate-cms.ts`.
- **Sitio público actual:**
  - `PublicSiteRepository` (`public-site-repository.ts`) lee `ChurchSettings` (identidad global) y `Sede` (`id, name, slug, location, city, address, pastorName, pastorEmail, logoKey`). `getPublicSiteForSede` devuelve `{ sede, churchName, contactEmail, phone }` con **contacto global**.
  - `PrismaPublicSiteImageRepository.list()` devuelve **todas** las `SiteImage` sin filtro; `getSiteImageGalleries()` no recibe ámbito. Las páginas `/web`, `/web/eventos`, `/web/predicas`, `/web/blog`, `/web/proyectos`, `/web/ofrendar` y **todas** las de `/web/[sede]/**` usan esas galerías globales.
  - `src/app/(public)/web/layout.tsx` pinta `PublicNavBar` + `ContactFooter` con `getPublicSite()` global para **todas** las rutas, incluidas las de sede. `/web/[sede]/page.tsx` muestra en el `Hero` `sede.name` y en la tarjeta el `sede.logoKey` (gestionado solo por superadmin en `/admin/sedes`).
  - `PublicNavBar`/`ContactFooter` son componentes de presentación que ya reciben `name`, `logoUrl`, `contactEmail`, `phone` por props; no requieren cambios si el layout les pasa los textos efectivos.
- **Borrado de sedes (`PrismaSedeRepository.deleteEligible`):** cuenta 8 relaciones (`user`, `invitation`, `post`, `sermon`, `event`, `project`, `bankAccount`, `donation`) y solo borra sedes vacías (`D-101`). La nueva relación `SiteImage.sede` debe añadirse al conteo para que una sede con imágenes propias no se borre como «vacía» ni se pierdan imágenes por cascada.
- **Docker / arranque (verificado):**
  - `docker-compose.yml` define `app` con `build: { context: ., dockerfile: Dockerfile }` y **sin** `command`/`entrypoint` que sustituya el de la imagen.
  - `Dockerfile` (runner) copia `prisma/`, `scripts/` y fija `CMD ["sh", "./scripts/start.sh"]`; `scripts/start.sh` tiene `set -e` y ejecuta `npx prisma migrate deploy`, luego `npx prisma generate` y por último `exec npm run start`.
  - `README.md` (línea ~70) ya documenta que «Las migraciones de PostgreSQL y `prisma generate` corren solas en el arranque del contenedor, gracias a `scripts/start.sh`».
  - **Conclusión:** la migración nueva se aplicará automáticamente al reconstruir y arrancar con `docker compose up -d --build` (la imagen debe reconstruirse para incluir el nuevo archivo de migración y el schema). **No se requiere modificar `docker-compose.yml`, `Dockerfile` ni `scripts/start.sh`.**

## Decisiones de diseño (`D-113`)

### 1. Modelo de datos y migración

Nueva migración `prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql` y cambios en `prisma/schema.prisma`:

- **`SiteImage` (imágenes por sede):**
  - `sedeId String?` — `null` = Global; valor = imágenes propias de esa sede.
  - Relación `sede Sede? @relation(fields: [sedeId], references: [id], onDelete: Cascade)` y `Sede.siteImages SiteImage[]`.
  - Se conserva `settingsId String` → `ChurchSettings` (no nulo, sigue siendo la configuración de la iglesia) y el índice existente; se añade `@@index([sedeId, slot, position])`.
  - `onDelete: Cascade` es seguro porque el borrado de sede solo procede si `deleteEligible` ve cero imágenes (se añade el conteo) y evita filas huérfanas si se borra por otra vía.
  - **Compatibilidad:** las `SiteImage` existentes quedan con `sedeId NULL` ⇒ pasan a ser **globales**, sin pérdida de datos ni cambio de datos.
  - En SQL: `ALTER TABLE "SiteImage" ADD COLUMN "sedeId" TEXT; CREATE INDEX "SiteImage_sedeId_slot_position_idx" ON "SiteImage"("sedeId","slot","position"); ALTER TABLE "SiteImage" ADD CONSTRAINT "SiteImage_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE CASCADE ON UPDATE CASCADE;`
- **`Sede` (textos propios de sitio):** tres columnas nullable nuevas:
  - `siteTitle String?` — nombre visible del sitio de la sede (independiente de `Sede.name`, que sigue siendo el nombre administrativo usado en panel/listados/rutas);
  - `contactEmail String?` — correo de contacto público de la sede;
  - `phone String?` — teléfono público de la sede.
  - En SQL: `ALTER TABLE "Sede" ADD COLUMN "siteTitle" TEXT, ADD COLUMN "contactEmail" TEXT, ADD COLUMN "phone" TEXT;`
  - No se añaden `currency` ni `timezone` por sede: **`Q-027`** las mantiene globales (`ChurchSettings`) porque las donaciones, reportes, montos y el calendario de eventos ya se calculan y formatean con la moneda/zona de la iglesia; cambiarlas por sede rompería reportes y mezclaría monedas.
- **Logo:** sigue siendo **solo global** (`ChurchSettings.logoKey/logoMime/logoSize`), editable únicamente por el superadmin desde el ámbito Global de `/admin/personalizar`. La personalización de sede **no** muestra ni acepta logo (`Q-028`, `Q-029`). `Sede.logoKey` existente se conserva sin cambios (solo se gestiona en `/admin/sedes`, que exige `manageSedes`, exclusivo del superadmin; no se añade ninguna vía nueva para que un pastor lo cambie). El encabezado/pie públicos usan siempre el logo global.

### 2. Qué es global y qué es por sede (respaldo campo a campo)

| Elemento | Global (solo superadmin) | Por sede (superadmin o ADMIN/PASTOR de esa sede) | Respaldo si la sede no lo define |
|---|---|---|---|
| Nombre visible del sitio | `ChurchSettings.name` | `Sede.siteTitle` | `Sede.name` (comportamiento actual del Hero de sede) |
| Correo de contacto | `ChurchSettings.contactEmail` | `Sede.contactEmail` | `ChurchSettings.contactEmail` |
| Teléfono | `ChurchSettings.phone` | `Sede.phone` | `ChurchSettings.phone` |
| Logo | `ChurchSettings.logoKey` | — (no editable; solo global) | — |
| Moneda | `ChurchSettings.currency` | — (global, `Q-027`) | — |
| Zona horaria | `ChurchSettings.timezone` | — (global, `Q-027`) | — |
| Galerías (`hero`, `sermons`, `events`, `blog`, `projects`, `giving`) | `SiteImage` con `sedeId = null` | `SiteImage` con `sedeId = sede.id` | **Por slot**: si la sede no tiene imágenes propias en ese slot, se muestran las globales de ese slot (si tampoco hay, vacío actual) |

- **`Q-028` (supuesto):** los textos por sede viven como columnas nullable en `Sede` (`siteTitle`, `contactEmail`, `phone`); vacío/`null` significa «usar el respaldo». El campo `siteTitle` vacío cae a `Sede.name`, no al nombre global, porque hoy `/web/[sede]` muestra `Sede.name` y se pide conservar lo que ya sale cuando no hay personalización.
- **`Q-029` (supuesto):** `Sede.logoKey` (logo de sede en `/admin/sedes`, solo superadmin) permanece como está fuera de `/admin/personalizar`; la personalización de sede no tiene logo y el logo público de cabecera/pie es el global. Si el usuario quiere eliminar también ese logo heredado de sede, se hará en otra historia.
- **Fallback de imágenes:** se resuelve **por slot**, no por sede completa: una sede puede tener imagen propia en `hero` y seguir mostrando la global en `events`. `/web` (Global) usa siempre solo las imágenes globales (`sedeId = null`).

### 3. Permisos y ámbitos

- `permission-matrix.ts`: añadir `'manageSettings'` a `ROLE_ACTIONS.ADMIN` y `ROLE_ACTIONS.PASTOR`. `VIEWER` **no** lo recibe. `manageSedes` no cambia.
- `AuthorizationService.can` no se modifica. Resultado:
  - `can(superadmin, 'manageSettings', null)` → `true` (Global).
  - `can(superadmin, 'manageSettings', sedeId)` → `true` (cualquier sede).
  - `can(admin|pastor, 'manageSettings', suSedeId)` → `true` (**solo su sede**).
  - `can(admin|pastor, 'manageSettings', null)` → `false` (**Global prohibido**).
  - `can(admin|pastor, 'manageSettings', otraSedeId)` → `false` (**otra sede prohibida**).
  - `can(viewer, 'manageSettings', cualquierScope)` → `false`.
  - `can(user, 'manageSedes', …)` → solo superadmin (logo/edit de sedes intactos).
- **Selector de ámbito:** ya cumple el requisito (superadmin = Global + todas las sedes; usuario de sede = solo su sede; Global nunca se le ofrece a un usuario de sede). No se modifica `scope-resolver.ts` ni `scope-picker.tsx`.
- **Autorización en servidor:** las acciones de `site` resuelven el **ámbito activo en servidor** con `resolveScopeFromRequest()` y `scopeSedeId(scope)`; nunca aceptan un `sedeId`/`scope` del cliente. Luego exigen `can(user, 'manageSettings', scopeId)`:
  - `scopeId === null` ⇒ solo superadmin puede guardar textos globales, logo y galerías globales.
  - `scopeId === sedeId` ⇒ superadmin o `ADMIN`/`PASTOR` de esa sede; `VIEWER` recibe «No tienes permiso para personalizar el sitio.».
  - Los casos de uso vuelven a comprobar `can` con el `scope` recibido y todos los filtros/escrituras de repositorio aplican `sedeId: scope` (global = `null`), con `notfound` si el recurso pertenece a otro ámbito.
- El permiso `manageSettings` no lo consume ningún otro módulo (verificado con búsqueda en `src/`), así que añadirlo a ADMIN/PASTOR no amplía otras acciones.

### 4. UI `/admin/personalizar`

- La página resuelve `const resolution = await resolveScopeFromRequest(); const scopeId = scopeSedeId(resolution.scope);` y `canManage = AuthorizationService.can(user, 'manageSettings', scopeId)`.
  - Sin sesión → `/login` (como hoy).
  - Sin permiso (`VIEWER` u otro caso) → tarjeta «No tienes permiso para personalizar el sitio.», sin cargar datos ni mostrar formularios.
- **Ámbito Global (`scopeId === null`, solo superadmin):**
  - `PageHeader` indica «Personalizar sitio público · Global».
  - `SiteSettingsForm` actual (nombre de la iglesia, correo, teléfono, moneda, zona horaria y **logo**) sin cambios de campos.
  - `SiteImagesManager` con las imágenes globales (`sedeId = null`) y copy que indica que son las imágenes globales y respaldo de las sedes sin imágenes propias.
- **Ámbito sede (`scopeId === sedeId`, superadmin o ADMIN/PASTOR de esa sede):**
  - `PageHeader` indica «Personalizar sitio público · {nombre de la sede}»; aviso claro de que el logo, la moneda y la zona horaria son globales y solo los cambia el superadministrador.
  - **Nuevo** `SedeSiteSettingsForm` (cliente): campos «Nombre visible del sitio (opcional)» (`name`), «Correo de contacto (opcional)» (`contactEmail`, email si hay valor) y «Teléfono (opcional)» (`phone`), con pistas que explican el respaldo (nombre → nombre de la sede; contacto/teléfono → datos globales) y valores almacenados (`null` → `''`). **No** muestra input de logo ni moneda/zona horaria. Envía a la misma Server Action `updateSiteSettingsAction` (que enruta según el ámbito activo del servidor).
  - `SiteImagesManager` con las imágenes de la sede (`sedeId = sede.id`), encabezado/copy «Imágenes de esta sede» y, en cada galería vacía, nota clara: «Esta galería no tiene imágenes propias; se muestran las imágenes globales como respaldo hasta que añadas una aquí.». Acciones de subir/editar alt/ordenar/retirar operan solo sobre el ámbito activo (validado en servidor).
- **Estilo y accesibilidad (`D-059`):** se reutilizan `PageHeader`, `Card`, `FormSection`, `InputField`, `Button`, `IconButton`, `EmptyState`; sin sombras pesadas ni `backdrop-blur`; textos en español cálido; labels asociados; errores `role="alert"` y éxito `role="status"`; objetivos ≥44 px; foco visible `ring-primary`; sin iconos nuevos fuera de `lucide-react`.
- **Al cambiar de ámbito** con el selector existente, la ruta se vuelve a renderizar con el cookie nuevo y muestra los textos/galerías del ámbito elegido; los estados de éxito/error de un ámbito no se mezclan con el otro (los componentes se remontan por ámbito/scope-key).

### 5. Acciones, casos de uso y repositorios

- **Repositorio de imágenes (`SiteImageRepository`):** todas las operaciones llevan ámbito explícito `scope: string | null` (`null` = Global):
  - `list(scope)`, `listBySlot(slot, scope)`, `create(data)` con `sedeId: scope`, `findById(id)` devuelve `sedeId`, `updateAlt(id, alt, scope)`, `reorder(slot, ids, scope)`, `delete(id, scope)`, `findSettingsId()`.
  - Las escrituras filtran `where: { id, sedeId: scope }` (o `updateMany` + `count === 1`) y devuelven `null`/`notfound` si la imagen es de otro ámbito; `reorder` solo actualiza IDs del slot y ámbito dados.
  - `SiteImage` de dominio añade `sedeId: string | null`; `SiteImageRecord`/`SiteImageRow` también.
- **Casos de uso de imágenes:** `uploadSiteImage(user, scope, input, deps)`, `updateSiteImage(user, scope, id, alt, deps)`, `deleteSiteImage(user, scope, id, deps)`, `reorderSiteImages(user, scope, slot, ids, deps)`; cada uno comprueba `can(user, 'manageSettings', scope)` antes de leer/escribir y pasa `scope` al repositorio. `uploadSiteImage` crea con `sedeId: scope`.
- **Textos globales:** `updateSiteSettings(user, input, logo, deps)` sigue exigiendo `can(user, 'manageSettings', null)` (solo superadmin), con logo/moneda/zona como hoy.
- **Textos de sede:** nuevo dominio `src/features/site/domain/sede-site-settings.ts` (`SedeSiteSettings`, `SedeSiteSettingsInput`, `validateSedeSiteSettings`, `resolveSedeSiteTexts(sede, church)` puro con el fallback de la tabla), nuevo repositorio `src/features/site/data/sede-site-settings-repository.ts` (`find(sedeId)`, `update(sedeId, settings)`, `findEffectiveChurch()` o lectura de `ChurchSettings.contactEmail/phone/name` reutilizando `SiteSettingsRepository`/`PublicSiteRepository`), y nuevo caso de uso `updateSedeSiteSettings(user, sedeId, input, deps)` que exige `can(user, 'manageSettings', sedeId)`, valida (email si no está vacío, longitudes razonables, `''` → `null`) y actualiza solo `siteTitle`, `contactEmail`, `phone` de esa `Sede`. No acepta logo, moneda ni zona horaria.
- **Acción de textos (`site-settings-action.ts`):** resuelve el ámbito activo en servidor; si es Global, valida y llama a `updateSiteSettings` con el logo del `FormData`; si es sede, ignora cualquier archivo `logo` del `FormData` y llama a `updateSedeSiteSettings` solo con `name`, `contactEmail`, `phone` (los campos `currency`/`timezone` del formulario global no se leen en sede). Mantiene la frontera `mutate`, el helper de revalidación de `D-108` y los mensajes en español; `revalidateCmsLayouts()` solo tras `ok`.
- **Acciones de imágenes (`site-image-actions.ts`):** resuelven el ámbito activo en servidor, exigen `can(user, 'manageSettings', scopeId)` (si no, `No tienes permiso para personalizar el sitio.` sin tocar BD/storage ni revalidar) y pasan `scopeId` a los cuatro casos de uso. Mantienen `mutate`, revalidación tras `ok`, compensación de storage y errores genéricos.
- **Lectura pública (`public-site-repository.ts` + `get-public-site.ts`):**
  - `PrismaPublicSiteImageRepository.list(scope: string | null)` filtra `where: { sedeId: scope }` (`null` = global) y ordena determinista (`position`, `createdAt`, `id`).
  - `getSiteImageGalleries(scope: string | null = null, repository?)`: con `scope = null` agrupa solo las globales (comportamiento de `/web`); con `scope = sedeId` lee las de la sede y las globales, agrupa ambas y aplica `resolveGalleriesWithGlobalFallback(sedeGalleries, globalGalleries)` (dominio `site-image.ts`): por cada slot, usa la galería de la sede si tiene ≥1 imagen; si no, la global; si tampoco, vacía. Solo se consulta la global si alguna galería de sede está vacía (o siempre en paralelo, sin cambiar el resultado).
  - `PublicSede` añade `siteTitle: string | null`, `contactEmail: string | null`, `phone: string | null`; `PrismaPublicSiteRepository.findBySlug`/`listSedes` los seleccionan.
  - `getPublicSiteForSede` devuelve `{ sede, churchName, siteName, contactEmail, phone }` donde `siteName = siteTitle?.trim() || sede.name` y `contactEmail`/`phone` son los efectivos con respaldo global (`resolveSedeSiteTexts`). Los campos `churchName`/`contactEmail`/`phone` siguen existiendo; el contacto pasa a ser el efectivo de la sede (con respaldo global idéntico al actual cuando está vacío), por lo que `/web/[sede]/ofrendar` y la acción pública de donaciones no cambian.

### 6. Sitio público

- **`/web` (Global):** siempre textos y galerías globales; sin cambios de comportamiento.
- **`/web/[sede]` y subrutas (`blog`, `eventos`, `predicas`, `proyectos`, `ofrendar`):**
  - **Galerías:** cada página de sede obtiene primero su sede/resultado y luego llama a `getSiteImageGalleries(sede.id)` (antes llamaba sin ámbito). `getSiteImageGalleries` aplica el respaldo por slot. Las páginas globales siguen llamando `getSiteImageGalleries()` (global).
  - **Cabecera y pie (chrome):** nuevo componente cliente `src/features/site/presentation/public-site-chrome.tsx` que recibe el `PublicSite` (global + sedes con sus textos) y `children`; usa `usePathname()` para detectar si la ruta es de sede (`/web/<slug>` donde `<slug>` coincide con una sede y no es un segmento estático reservado `blog`, `predicas`, `eventos`, `proyectos`, `ofrendar`), elige `resolveSedeSiteTexts(sede, church)` y renderiza `PublicNavBar` (nombre efectivo + **logo global**) + `main` + `ContactFooter` (nombre/contacto/teléfono efectivos). En `/web` y páginas globales usa los textos globales actuales. `src/app/(public)/web/layout.tsx` pasa de renderizar directamente el chrome a envolver `children` con `PublicSiteChrome`.
  - **Hero de sede (`/web/[sede]/page.tsx`):** usa `site.siteName` como título efectivo (antes `sede.name`); el resto de la página (pastor, ubicación, logo de sede heredado si existe) no cambia. Los encabezados de subpágina («Eventos de {sede.name}», etc.) mantienen el nombre administrativo de la sede; el nombre público personalizado se ve en cabecera, pie y Hero.
  - **Contacto:** el pie de las páginas de sede muestra correo/teléfono efectivos (sede si existen, si no globales), tal como se pide «los textos (nombre, contacto, etc.) sí se pueden modificar por sede, igual que lo global».

### 7. Revalidación y borrado de sedes

- **Revalidación:** se sigue usando `revalidateCmsLayouts()` (admin + público) solo tras `ok` en las acciones de textos e imágenes, tanto en Global como en sede; no se modifica `src/lib/cache/revalidate-cms.ts`.
- **Borrado de sedes:** `PrismaSedeRepository.deleteEligible` añade `tx.siteImage.count({ where: { sedeId: id } })` a la lista de dependencias; una sede con imágenes propias devuelve `hasDependencies` y no se borra (coherente con `D-101` y con `onDelete: Cascade` como red de seguridad).

## Plan técnico breve

- **Módulos:** feature `site` (`domain/{site-image,site-settings,public-site,sede-site-settings}.ts`, `data/{site-image-repository,site-settings-repository,sede-site-settings-repository,public-site-repository}.ts`, `application/{upload-site-image,update-site-image,delete-site-image,reorder-site-images,update-site-settings,update-sede-site-settings,get-public-site}.ts`, `actions/{site-image-actions,site-settings-action}.ts`, `presentation/{site-settings-form,sede-site-settings-form,site-images-manager,site-image-slot,public-site-chrome}.tsx`), `auth/domain/permission-matrix.ts`, página admin `/admin/personalizar`, layout público y páginas `/web/[sede]/**`.
- **Patrones:** ámbito explícito (`string | null`, `null` = Global) como parámetro obligatorio de dominio/datos/aplicación; autorización `can(user,'manageSettings', scope)` en acción y caso de uso; repositorio Prisma con filtros de ámbito en todas las lecturas/escrituras; dominio puro para validación y fallback (`validateSedeSiteSettings`, `resolveSedeSiteTexts`, `resolveGalleriesWithGlobalFallback`); mapper DTO ↔ dominio; acciones `'use server'` solo con funciones `async` (guardia `src/test/use-server-exports.test.ts` intacta) y estados en `site-action-states.ts`; componentes cliente sin lógica de negocio (solo presentación + `useActionState`).
- **Migración segura:** columnas nullable sin backfill; las imágenes actuales quedan globales (`sedeId NULL`) y las sedes sin textos nuevos usan exactamente el respaldo actual. Al arrancar el contenedor, `scripts/start.sh` ejecuta `prisma migrate deploy && prisma generate` automáticamente (verificado); basta reconstruir la imagen (`docker compose up -d --build`).
- **Riesgo controlado:** el cambio de firma de `getSiteImageGalleries`/casos de uso de imágenes y la adición de campos a `PublicSede` obligan a actualizar tests de contrato (listados abajo) y fixtures; no se debilita ninguna aserción, solo se adapta al nuevo contrato de ámbito.

---

## `US-057` — Personalización independiente por sede y Global (logo solo global)

> **Como** superadministrador o responsable de una sede, **quiero** personalizar las imágenes y los textos del sitio de cada sede de forma independiente y que el Global tenga los suyos, con el logo reservado al superadministrador, **para** que cada comunidad muestre su propia identidad sin cambiar lo de otra sede ni lo global.

- **Estado:** `[x]` Implementada el 2026-12-26 — pendiente de revisión (`T-235`…`T-240`).
- **Usabilidad al terminar:**
  - El superadmin entra a `/admin/personalizar` con el selector de ámbito (Global + todas las sedes). En **Global** edita nombre, correo, teléfono, moneda, zona horaria, **logo** y las galerías globales. Cambiando a una **sede** edita su nombre visible, correo, teléfono y sus galerías propias, sin ver logo/moneda/zona. Si una sede no tiene imágenes en una galería, la UI lo explica y en público se ven las globales como respaldo.
  - Un `ADMIN` o `PASTOR` de sede entra a `/admin/personalizar`: no ve Global (selector solo con su sede), edita textos e imágenes de **su sede**, no puede subir/cambiar el logo ni modificar otra sede ni el Global (rechazado también en servidor). Un `VIEWER` ve el aviso de permiso.
  - En público, `/web` usa siempre lo global; `/web/[sede]` y sus subrutas usan textos e imágenes de la sede con respaldo campo a campo/slot en lo global; el logo de cabecera/pie es el global. Los datos actuales siguen viéndose igual (las imágenes existentes quedan como globales).
  - Al reconstruir y arrancar con `docker compose up -d --build`, la migración se aplica sola (ya lo garantiza `scripts/start.sh`).

### Criterios de aceptación

1. **Schema, migración y compatibilidad**
   - **Dado** `prisma/schema.prisma`, **cuando** se revisa, **entonces** `SiteImage` tiene `sedeId String?`, relación `sede Sede?` con `onDelete: Cascade`, índice `[sedeId, slot, position]`, conserva `settingsId`/`ChurchSettings`; `Sede` tiene `siteTitle String?`, `contactEmail String?`, `phone String?` y `siteImages SiteImage[]`.
   - **Dado** una base de datos con migraciones hasta `20261219000001_add_site_images` y `SiteImage` existentes, **cuando** se aplica la migración nueva (`prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql`), **entonces** todas las filas existentes quedan con `sedeId NULL` (globales) sin pérdida de datos, la FK y el índice existen, y `prisma migrate deploy && prisma generate` en `scripts/start.sh` la aplica al arrancar el contenedor. `docker-compose.yml`, `Dockerfile` y `scripts/start.sh` no se modifican.
   - **Dado** `PrismaSedeRepository.deleteEligible`, **cuando** una sede tiene al menos una `SiteImage` con `sedeId = id`, **entonces** devuelve `hasDependencies` y no borra; sin imágenes propias y sin otras dependencias sigue borrando como antes.
2. **Permisos por rol y ámbito**
   - **Dado** `ROLE_ACTIONS`, **cuando** se inspecciona, **entonces** `ADMIN` y `PASTOR` incluyen `manageSettings`; `VIEWER` no; `manageSedes` sigue solo para superadmin.
   - **Dado** `AuthorizationService.can`, **entonces**: superadmin puede `manageSettings` en `null` y en cualquier `sedeId`; `ADMIN`/`PASTOR` puede en **su** `sedeId` y **no** en `null` ni en otra sede; `VIEWER` no puede en ningún ámbito; `null` user no puede.
   - **Dado** el selector de ámbito (sin cambios), **cuando** entra un superadmin, **entonces** ve Global + todas las sedes; **cuando** entra un `ADMIN`/`PASTOR`/`VIEWER`, **entonces** solo ve su sede (Global no aparece).
   - **Dado** una petición manipulada a las acciones de `site` con un `sedeId`/scope ajeno en el formulario, **cuando** se ejecuta, **entonces** el servidor ignora el cliente, resuelve el ámbito activo permitido y responde `No tienes permiso para personalizar el sitio.` sin escribir BD/storage ni revalidar; los casos de uso `uploadSiteImage`/`updateSiteImage`/`deleteSiteImage`/`reorderSiteImages`/`updateSedeSiteSettings` devuelven `forbidden` si el usuario no tiene `manageSettings` en el `scope` recibido, y `notfound` si la imagen pertenece a otro ámbito.
3. **Textos independientes por sede y Global**
   - **Dado** el ámbito Global y un superadmin, **cuando** guarda nombre/correo/teléfono/moneda/zona/logo, **entonces** se actualiza `ChurchSettings` como hoy y `revalidateCmsLayouts()` invalida admin y público; las galerías globales (`sedeId = null`) no se tocan.
   - **Dado** el ámbito de una sede y un `ADMIN`/`PASTOR` de esa sede (o superadmin con esa sede activa), **cuando** guarda `siteTitle`, `contactEmail`, `phone`, **entonces** solo se actualizan esas columnas de esa `Sede`; un `logo` enviado en el `FormData` se ignora (no se sube a RustFS ni cambia `ChurchSettings` ni `Sede.logoKey`); la moneda/zona horaria no se modifican; `revalidateCmsLayouts()` se ejecuta solo tras `ok`. `siteTitle` vacío se guarda como `null`; `contactEmail` vacío se guarda como `null`; un correo no vacío inválido devuelve error de validación sin escribir.
   - **Dado** la UI de `/admin/personalizar` en ámbito Global, **entonces** muestra el `SiteSettingsForm` con logo + `SiteImagesManager` global; **dado** ámbito sede, **entonces** muestra `SedeSiteSettingsForm` (nombre visible, correo, teléfono; sin input de logo/moneda/zona) + `SiteImagesManager` de la sede con la nota de respaldo global en galerías vacías y aviso de que logo/moneda/zona son globales; **dado** un `VIEWER` o sin permiso, **entonces** muestra la tarjeta «No tienes permiso para personalizar el sitio.» sin formularios ni consultas de datos.
4. **Imágenes independientes por sede con respaldo global por slot**
   - **Dado** el repositorio de imágenes, **cuando** se listan/crean/actualizan/ordenan/borran con `scope = null`, **entonces** todas las consultas filtran `sedeId: null`; **cuando** `scope = sedeId`, **entonces** filtran `sedeId` y nunca leen ni modifican imágenes de otro ámbito.
   - **Dado** una sede con imágenes propias en `hero` y ninguna en `events`, y el Global con imágenes en `hero` y `events`, **cuando** se pide `getSiteImageGalleries(sedeId)`, **entonces** `hero` devuelve solo las de la sede (no las globales) y `events` devuelve las globales; un slot vacío en ambos queda vacío. `getSiteImageGalleries(null)` (o sin argumento) devuelve solo las globales.
   - **Dado** el gestor de imágenes en ámbito sede, **cuando** se sube/edita alt/reordena/retira, **entonces** la acción usa el ámbito activo de la sede; las imágenes globales no aparecen en el gestor de la sede ni pueden retirarse desde él.
5. **Sitio público con fallback campo a campo**
   - **Dado** `/web` y sus subrutas globales, **cuando** se renderizan, **entonces** usan siempre `ChurchSettings` y las galerías globales (`sedeId = null`), sin cambios respecto a hoy.
   - **Dado** una sede con `siteTitle`, `contactEmail`, `phone` definidos, **cuando** se abre `/web/[sede]` o una subruta de esa sede, **entonces** la cabecera, el pie y el Hero usan el nombre visible de la sede y el contacto/teléfono de la sede; el logo de cabecera/pie es el global (`ChurchSettings.logoKey`). **Dado** una sede sin esos campos, **entonces** el nombre visible es `Sede.name` y el contacto/teléfono son los de `ChurchSettings` (lo que sale hoy).
   - **Dado** una sede con imágenes propias en algunas galerías y otras vacías, **cuando** se abre `/web/[sede]`, `/web/[sede]/eventos`, `/web/[sede]/predicas`, `/web/[sede]/blog`, `/web/[sede]/proyectos` o `/web/[sede]/ofrendar`, **entonces** cada sección muestra su galería de sede si existe o la global de ese slot como respaldo; nunca mezcla imágenes de otra sede.
   - **Dado** el layout público con una ruta global (`/web/blog`) y una sede cuyo slug no coincide con segmentos estáticos (`blog`, `predicas`, `eventos`, `proyectos`, `ofrendar`), **cuando** se elige el chrome, **entonces** `/web/blog` usa textos globales y `/web/<slug-sede>/...` usa los de esa sede.
6. **Pruebas reales, sin manipulación y actualizadas al nuevo contrato**
   - **Dado** los tests nuevos, **cuando** se ejecutan, **entonces** cubren: permisos (`permission-matrix.test.ts`, `authorization-service.test.ts` actualizados: ADMIN/PASTOR `manageSettings` solo en su sede, Global solo superadmin, VIEWER no); validación y fallback de textos (`sede-site-settings.test.ts`); repositorio de textos de sede (`sede-site-settings-repository.test.ts`); caso de uso `update-sede-site-settings.test.ts` (autorización por ámbito, sin logo/moneda, validación, error); fallback de galerías por slot (`site-image.test.ts` y `get-public-site-galleries.test.ts`); casos de uso y repositorio de imágenes con `scope` y aislamiento (`site-image-repository.test.ts`, `upload/update/delete/reorder-site-image.test.ts`, `site-image-fakes.ts`); acciones `site-image-actions.test.ts` y `site-settings-action.test.ts` (superadmin Global, ADMIN/PASTOR sede propia, prohibitido ajeno/Global/logo en sede, revalidación admin+público solo tras ok, sin revalidación en fallo); `SedeSiteSettingsForm` render/validación/estado (`sede-site-settings-form.test.tsx`); `SiteImagesManager` global vs sede con nota de respaldo (`site-images-manager.test.tsx`, `site-image-slot.test.tsx` si se añade prop de nota); `PublicSiteChrome` (`public-site-chrome.test.tsx`) y `web/layout.test.tsx` (global vs sede con override y fallback); `personalizar/page.test.tsx` (Global solo superadmin con logo; sede para ADMIN/PASTOR/superadmin sin logo; VIEWER sin permiso; llamadas a repositorios con el ámbito correcto); páginas `/web/[sede]/**` llamando a `getSiteImageGalleries(sede.id)` y usando `siteName`/contacto efectivo; `sede-deletion-repository.test.ts` (dependencia `siteImage`).
   - **Dado** los tests existentes que cambian de contrato, **cuando** se actualizan, **entonces** se adaptan a las firmas con ámbito y a los campos nuevos de `PublicSede`/`PublicSiteForSede` (`fixtures.ts`, `public-site-repository.test.ts`, `get-public-site-for-sede.test.ts`, `site-settings-reflection.test.ts`, `public-site.test.ts`, `site-settings.test.ts`, `update-site-settings.test.ts` si aplica, `public-components.test.tsx` si cambia el chrome) sin eliminar casos ni debilitar aserciones ajenas; `src/test/use-server-exports.test.ts` sigue pasando (las acciones solo exportan funciones `async`).
7. **Calidad y alcance**
   - **Dado** el proyecto, **cuando** se ejecutan `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`, **entonces** todo queda en verde y el build compila `/admin/personalizar`, `/web/[sede]` y el resto de rutas públicas.
   - **Dado** el diff final, **entonces** solo se tocan los archivos permitidos abajo; no se modifica `docker-compose.yml`, `Dockerfile`, `scripts/start.sh`, `revalidate-cms.ts`, `shell/**`, `proxy.ts`, `sedes/presentation/**`, `setup/**`, `package.json`/lock ni dependencias; sin `git commit`.

### Tareas

- `[x]` **`T-235`** — Schema Prisma, migración y dependencia de borrado de sede:
  - `prisma/schema.prisma`: en `SiteImage` añadir `sedeId String?`, relación `sede Sede? @relation(fields: [sedeId], references: [id], onDelete: Cascade)` e índice `@@index([sedeId, slot, position])`; en `Sede` añadir `siteTitle String?`, `contactEmail String?`, `phone String?` y `siteImages SiteImage[]`.
  - Crear `prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql` con las sentencias exactas de la sección 1 (`ALTER TABLE` add nullable columns, índice, FK con `ON DELETE CASCADE ON UPDATE CASCADE`); sin backfill (las imágenes existentes quedan globales con `sedeId NULL`).
  - `src/features/sedes/data/sede-repository.ts`: añadir `tx.siteImage.count({ where: { sedeId: id } })` a las dependencias de `deleteEligible`.
  - No modificar Docker: verificado que `scripts/start.sh` (invocado por `Dockerfile` `CMD`, sin `command` en `docker-compose.yml`) ejecuta `prisma migrate deploy && prisma generate` al arrancar.
- `[x]` **`T-236`** — Permisos, dominio con ámbito y fallbacks puros:
  - `src/features/auth/domain/permission-matrix.ts`: añadir `'manageSettings'` a `ROLE_ACTIONS.ADMIN` y `ROLE_ACTIONS.PASTOR` (no a `VIEWER`).
  - `src/features/site/domain/site-image.ts`: añadir `sedeId: string | null` a `SiteImage`, `SiteImageRecord`, `SiteImageRow`; añadir `resolveGalleriesWithGlobalFallback(sedeGalleries, globalGalleries)` puro (por slot: sede si tiene ≥1, si no global).
  - Nuevo `src/features/site/domain/sede-site-settings.ts`: `SedeSiteSettings { sedeId, siteTitle, contactEmail, phone }`, `SedeSiteSettingsInput`, `validateSedeSiteSettings` (`''` → `null`, email válido si hay valor, longitudes razonables) y `resolveSedeSiteTexts(sede, church)` con el fallback de la tabla (`siteTitle || sede.name`; `contactEmail || church.contactEmail`; `phone || church.phone`).
  - `src/features/site/domain/public-site.ts`: añadir `siteTitle`, `contactEmail`, `phone` (nullable) a `PublicSede`; ampliar `PublicSedeSite` en aplicación con `siteName`.
- `[x]` **`T-237`** — Repositorios y casos de uso con ámbito explícito:
  - `src/features/site/data/site-image-repository.ts`: interfaz e implementación con `scope: string | null` en `list(scope)`, `listBySlot(slot, scope)`, `updateAlt(id, alt, scope)`, `reorder(slot, ids, scope)`, `delete(id, scope)` y `create(data)` con `sedeId`; `findById` devuelve `sedeId`; escrituras filtradas por `sedeId: scope` y `notfound`/`null` si el recurso es de otro ámbito; `reorder` en transacción solo con IDs del slot y ámbito.
  - Nuevo `src/features/site/data/sede-site-settings-repository.ts`: leer/actualizar `siteTitle`, `contactEmail`, `phone` de una `Sede` por id (+ lectura de contacto global para el fallback efectivo si se necesita en la página/UI) sin tocar `SedeRepository` de `sedes`.
  - `src/features/site/data/public-site-repository.ts`: `PrismaPublicSiteImageRepository.list(scope: string | null)` con `where: { sedeId: scope }`; `sedeSelect` incluye `siteTitle`, `contactEmail`, `phone`.
  - `src/features/site/application/upload-site-image.ts`, `update-site-image.ts`, `delete-site-image.ts`, `reorder-site-images.ts`: añadir `scope: string | null` a la firma, exigir `AuthorizationService.can(user, 'manageSettings', scope)` y pasar `scope` al repositorio (`create` con `sedeId: scope`).
  - Nuevo `src/features/site/application/update-sede-site-settings.ts`: exige `can(user,'manageSettings', sedeId)`, valida con `validateSedeSiteSettings`, actualiza solo los tres campos de esa sede; nunca logo/moneda/zona.
  - `src/features/site/application/get-public-site.ts`: `getSiteImageGalleries(scope: string | null = null, repository?)` con fallback por slot para sede (lee sede y global); `getPublicSiteForSede` devuelve `sede`, `churchName`, `siteName` efectivo, `contactEmail`/`phone` efectivos (`resolveSedeSiteTexts`).
- `[x]` **`T-238`** — Acciones de servidor y UI `/admin/personalizar`:
  - `src/features/site/actions/site-settings-action.ts`: resolver ámbito activo con `resolveScopeFromRequest()` + `scopeSedeId`; Global → `updateSiteSettings` con logo; sede → `updateSedeSiteSettings` sin leer ni subir logo ni moneda/zona; conservar `mutate`, helper de revalidación y mensajes; `revalidateCmsLayouts()` solo tras `ok`.
  - `src/features/site/actions/site-image-actions.ts`: resolver ámbito activo en servidor, comprobar `can(user,'manageSettings', scopeId)` (si no, `No tienes permiso para personalizar el sitio.`), pasar `scopeId` a los cuatro casos de uso; conservar compensación, errores y revalidación.
  - `src/app/(admin)/admin/personalizar/page.tsx`: usar `resolveScopeFromRequest()`; `canManage = can(user,'manageSettings', scopeId)`; sin permiso → tarjeta actual; Global (superadmin) → `SiteSettingsForm` + `SiteImagesManager` global; sede → `SedeSiteSettingsForm` + `SiteImagesManager` de la sede con aviso de logo/moneda/zona globales y `PageHeader` con nombre de sede; cargar solo los datos del ámbito (imágenes con `list(scopeId)`); clave de remonte por ámbito si hace falta para no mezclar estados.
  - Nuevo `src/features/site/presentation/sede-site-settings-form.tsx`: formulario cliente con `useActionState(updateSiteSettingsAction, INITIAL_SETTINGS_STATE)`, campos Nombre visible del sitio (opcional, pista del respaldo `Sede.name`), Correo de contacto (opcional, pista del respaldo global), Teléfono (opcional, pista del respaldo global); sin logo/moneda/zona; feedback `role="alert"`/`role="status"`; estilos `D-059`.
  - `src/features/site/presentation/site-images-manager.tsx` (y `site-image-slot.tsx` si se pasa nota): props de ámbito (`scope: 'global' | 'sede'`, nombre visible) para copy de encabezado y nota de respaldo global en galerías vacías de sede; sin cambiar el contrato de las acciones (`FormData` sigue igual, el ámbito lo resuelve el servidor).
  - Conservar `SiteSettingsForm` para Global (sin cambios funcionales; copy opcional aclarando que es Global).
- `[x]` **`T-239`** — Sitio público con textos y galerías por sede:
  - Nuevo `src/features/site/presentation/public-site-chrome.tsx` (cliente): recibe `site: PublicSite` y `children`; con `usePathname()` detecta `/web/<slug>` de sede (excluyendo segmentos estáticos reservados `blog`, `predicas`, `eventos`, `proyectos`, `ofrendar`), elige textos efectivos de la sede con fallback global y renderiza `PublicNavBar` (nombre + **logo global**) + `main` (mismas clases actuales) + `ContactFooter` (nombre/contacto/teléfono efectivos).
  - `src/app/(public)/web/layout.tsx`: usar `PublicSiteChrome` en lugar de montar `PublicNavBar`/`ContactFooter` directamente, conservando `getPublicSite()`, `redirect('/setup')` y `dynamic`.
  - `src/app/(public)/web/[sede]/page.tsx`: usar `site.siteName` en el `Hero`; `getSiteImageGalleries(site.sede.id)` tras resolver la sede; conservar pastor/ubicación/logo de sede heredado y enlaces.
  - `src/app/(public)/web/[sede]/{blog,eventos,predicas,proyectos,ofrendar}/page.tsx`: resolver primero la sede/resultado (con `notFound()` si no existe) y llamar a `getSiteImageGalleries(sede.id)` para las galerías (fallback global aplicado por el caso de uso); no cambiar el resto del contenido. Las páginas globales `/web/**` siguen con `getSiteImageGalleries()`.
- `[x]` **`T-240`** — Tests nuevos y actualización honesta, compuertas y documentación:
  - Crear: `src/features/site/domain/__tests__/sede-site-settings.test.ts`, `src/features/site/data/__tests__/sede-site-settings-repository.test.ts`, `src/features/site/application/__tests__/update-sede-site-settings.test.ts`, `src/features/site/presentation/__tests__/sede-site-settings-form.test.tsx`, `src/features/site/presentation/__tests__/public-site-chrome.test.tsx`.
  - Actualizar sin debilitar: `src/features/auth/domain/__tests__/permission-matrix.test.ts`, `src/features/auth/application/__tests__/authorization-service.test.ts`, `src/features/site/__tests__/fixtures.ts`, `src/features/site/domain/__tests__/{site-image,public-site,site-settings}.test.ts`, `src/features/site/data/__tests__/{site-image-repository,public-site-repository}.test.ts`, `src/features/site/application/__tests__/{upload-site-image,update-site-image,delete-site-image,reorder-site-images,get-public-site-galleries,get-public-site-for-sede,site-settings-reflection,update-site-settings}.test.ts` (los que cambian de firma/contrato), `src/features/site/application/__tests__/site-image-fakes.ts`, `src/features/site/actions/__tests__/{site-image-actions,site-settings-action}.test.ts`, `src/features/site/presentation/__tests__/{site-images-manager,site-image-slot,site-settings-form}.test.tsx` (los afectados por copy/props), `src/app/(admin)/admin/personalizar/page.test.tsx`, `src/app/(public)/web/layout.test.tsx`, `src/app/(public)/web/[sede]/page.test.tsx`, `src/app/(public)/web/[sede]/{blog,eventos,predicas,proyectos,ofrendar}/page.test.tsx`, `src/features/sedes/data/__tests__/sede-deletion-repository.test.ts`.
  - Cobertura mínima de los tests nuevos/actualizados: los criterios 1–6 (permisos, ámbito en servidor, textos sede/global con fallback, imágenes por sede con fallback por slot y aislamiento, UI Global vs sede sin logo en sede, chrome público global vs sede, migración/`deleteEligible`).
  - Ejecutar el test enfocado de `src/features/site src/features/auth src/app/(admin)/admin/personalizar src/app/(public)/web src/features/sedes/data` y después `npm run test`, `npm run lint`, `npm run typecheck`, `npm run build`; registrar comandos y resultados reales en este documento y en `memory.md`.
  - Actualizar `docs/features/021-personalizacion-por-sede.md` (estado real de `US-057`) y `memory.md` (roadmap `F-21`, estado, bitácora) sin borrar historial; sin `git commit`.

### Archivos permitidos/esperados

- **Schema y migración:**
  - `prisma/schema.prisma`
  - `prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql` (nuevo)
- **Producción — dominio/datos/aplicación:**
  - `src/features/auth/domain/permission-matrix.ts`
  - `src/features/site/domain/site-image.ts`
  - `src/features/site/domain/public-site.ts`
  - `src/features/site/domain/sede-site-settings.ts` (nuevo)
  - `src/features/site/data/site-image-repository.ts`
  - `src/features/site/data/sede-site-settings-repository.ts` (nuevo)
  - `src/features/site/data/public-site-repository.ts`
  - `src/features/site/application/upload-site-image.ts`
  - `src/features/site/application/update-site-image.ts`
  - `src/features/site/application/delete-site-image.ts`
  - `src/features/site/application/reorder-site-images.ts`
  - `src/features/site/application/update-sede-site-settings.ts` (nuevo)
  - `src/features/site/application/get-public-site.ts`
  - `src/features/site/actions/site-image-actions.ts`
  - `src/features/site/actions/site-settings-action.ts`
  - `src/features/site/actions/site-action-states.ts` (solo si se necesitan nuevos mensajes/estados; sin exportar objetos desde `'use server'`)
  - `src/features/sedes/data/sede-repository.ts` (solo `deleteEligible`: conteo `siteImage`)
- **Producción — presentación y rutas:**
  - `src/features/site/presentation/sede-site-settings-form.tsx` (nuevo)
  - `src/features/site/presentation/public-site-chrome.tsx` (nuevo)
  - `src/features/site/presentation/site-images-manager.tsx`
  - `src/features/site/presentation/site-image-slot.tsx` (solo nota de respaldo/vacío, si aplica)
  - `src/features/site/presentation/site-settings-form.tsx` (solo copy de ámbito Global, sin quitar campos)
  - `src/app/(admin)/admin/personalizar/page.tsx`
  - `src/app/(public)/web/layout.tsx`
  - `src/app/(public)/web/[sede]/page.tsx`
  - `src/app/(public)/web/[sede]/blog/page.tsx`
  - `src/app/(public)/web/[sede]/eventos/page.tsx`
  - `src/app/(public)/web/[sede]/predicas/page.tsx`
  - `src/app/(public)/web/[sede]/proyectos/page.tsx`
  - `src/app/(public)/web/[sede]/ofrendar/page.tsx`
- **Tests nuevos:**
  - `src/features/site/domain/__tests__/sede-site-settings.test.ts`
  - `src/features/site/data/__tests__/sede-site-settings-repository.test.ts`
  - `src/features/site/application/__tests__/update-sede-site-settings.test.ts`
  - `src/features/site/presentation/__tests__/sede-site-settings-form.test.tsx`
  - `src/features/site/presentation/__tests__/public-site-chrome.test.tsx`
- **Tests de contrato actualizados (sin debilitar):**
  - `src/features/auth/domain/__tests__/permission-matrix.test.ts`
  - `src/features/auth/application/__tests__/authorization-service.test.ts`
  - `src/features/site/__tests__/fixtures.ts`
  - `src/features/site/domain/__tests__/site-image.test.ts`
  - `src/features/site/domain/__tests__/public-site.test.ts`
  - `src/features/site/domain/__tests__/site-settings.test.ts`
  - `src/features/site/data/__tests__/site-image-repository.test.ts`
  - `src/features/site/data/__tests__/public-site-repository.test.ts`
  - `src/features/site/application/__tests__/upload-site-image.test.ts`
  - `src/features/site/application/__tests__/update-site-image.test.ts`
  - `src/features/site/application/__tests__/delete-site-image.test.ts`
  - `src/features/site/application/__tests__/reorder-site-images.test.ts`
  - `src/features/site/application/__tests__/get-public-site-galleries.test.ts`
  - `src/features/site/application/__tests__/get-public-site-for-sede.test.ts`
  - `src/features/site/application/__tests__/site-settings-reflection.test.ts`
  - `src/features/site/application/__tests__/update-site-settings.test.ts` (solo si cambia el contrato de ámbito)
  - `src/features/site/application/__tests__/site-image-fakes.ts`
  - `src/features/site/actions/__tests__/site-image-actions.test.ts`
  - `src/features/site/actions/__tests__/site-settings-action.test.ts`
  - `src/features/site/presentation/__tests__/site-images-manager.test.tsx`
  - `src/features/site/presentation/__tests__/site-image-slot.test.tsx`
  - `src/features/site/presentation/__tests__/site-settings-form.test.tsx` (solo copy/contrato de Global, si aplica)
  - `src/features/site/presentation/__tests__/public-components.test.tsx` (solo si el chrome/fixtures lo afecta)
  - `src/app/(admin)/admin/personalizar/page.test.tsx`
  - `src/app/(public)/web/layout.test.tsx`
  - `src/app/(public)/web/[sede]/page.test.tsx`
  - `src/app/(public)/web/[sede]/blog/page.test.tsx`
  - `src/app/(public)/web/[sede]/eventos/page.test.tsx`
  - `src/app/(public)/web/[sede]/predicas/page.test.tsx`
  - `src/app/(public)/web/[sede]/proyectos/page.test.tsx`
  - `src/app/(public)/web/[sede]/ofrendar/page.test.tsx`
  - `src/features/sedes/data/__tests__/sede-deletion-repository.test.ts`
- **Documentación:**
  - `docs/features/021-personalizacion-por-sede.md`
  - `memory.md`
- **Prohibido tocar:** `docker-compose.yml`, `Dockerfile`, `scripts/start.sh` (verificados; no requieren cambios), `src/lib/cache/revalidate-cms.ts`, `src/features/shell/**`, `src/features/auth/application/authorization-service.ts` (ya soporta sede/global por `scope`), `src/features/sedes/presentation/**`, `src/features/setup/**`, `src/features/users/**`, `src/features/panel/**`, `src/features/donations/**`, `src/features/blog/**`, `src/features/sermons/**`, `src/features/events/**`, `src/features/projects/**`, páginas globales `/web/*.tsx` fuera de las listadas, `src/proxy.ts`, `src/app/(admin)/admin/personalizar` fuera de `page.tsx`, `package.json`/`package-lock.json`, dependencias, `docs/features/0*` históricos, otros tests ajenos; sin `git commit`.

### Referencias de estilo

- `docs/pantatallas/graphite_blue_design_system.md` (`D-059`): superficies grafito, hairline `border-line`, texto `text-ink`/`text-ink-2`, interacción `text-primary`/foco visible `ring-primary`, sin sombras pesadas ni `backdrop-blur`, `tabular-nums`, objetivos ≥44 px.
- `D-061`: iconos `lucide-react` por nombre cuando haga falta (p. ej. avisos), decorativos ocultos a lectores; sin librerías nuevas.
- `D-065`: marcos de imagen grafito reutilizados en `SiteImageSlot`/`SiteImageFrame`; no se cambian.
- `D-108`: los archivos `'use server'` solo exportan funciones `async`; estados/tipos viven en `site-action-states.ts`; revalidación envuelta sin lanzar al error boundary.
- `D-101`: el borrado de sedes protege todas las dependencias reales; la nueva relación `SiteImage.sede` se añade al conteo.
- Componentes existentes reutilizados sin cambios: `PageHeader`, `Card`, `FormSection`, `InputField`, `Button`, `IconButton`, `EmptyState`, `Badge`, `SectionHeader`, `PublicNavBar`, `ContactFooter`.

### Supuestos registrados (`Q-026`…`Q-029`)

- **`Q-026` (US-056):** se conserva el botón Pausar/Reanudar y la pausa al hover/foco en los carruseles (WCAG 2.2.2) aunque el usuario pidió «solo flechas»; si lo pide después, se retira en otra historia.
- **`Q-027` (US-057):** moneda y zona horaria siguen siendo **globales** (`ChurchSettings.currency`/`timezone`) y no se editan por sede, porque reportes, donaciones y calendario dependen de ellas y cambiarlas por sede rompería la consistencia. Si el usuario quiere moneda/zona por sede, se decidirá en otra historia junto con el impacto en reportes.
- **`Q-028` (US-057):** los textos por sede se guardan como columnas nullable en `Sede` (`siteTitle`, `contactEmail`, `phone`); el nombre visible vacío cae a `Sede.name` (no al nombre global) para conservar lo que ya sale hoy, y contacto/teléfono vacíos caen a `ChurchSettings`.
- **`Q-029` (US-057):** el logo es solo global (`ChurchSettings.logoKey`), editable solo por superadmin en el ámbito Global; la personalización de sede no muestra ni acepta logo. `Sede.logoKey` heredado (gestionado solo por superadmin en `/admin/sedes`) se conserva sin cambios y no se añade ninguna vía nueva para cambiarlo; el logo de cabecera/pie público es siempre el global.

### Verificación real de `US-057` (2026-12-26)

- **Estado:** implementada, **pendiente de revisión** (el implementador no aprueba su propio trabajo). Sin `git commit`.
- **Comandos reales ejecutados tras el último cambio:**
  - `npx prisma generate` → Prisma Client v6.19.3 generado; `DATABASE_URL=… npx prisma validate` → «The schema at prisma/schema.prisma is valid».
  - Enfocado `npx vitest run src/features/site src/features/auth "src/app/(admin)/admin/personalizar" "src/app/(public)/web" src/features/sedes/data src/features/sedes/application src/test/use-server-exports.test.ts` → **72 archivos / 397 tests en verde**.
  - `npm run test` → **258 archivos / 1420 tests en verde** (ninguno omitido).
  - `npm run lint` → exit 0; `npm run typecheck` → exit 0; `npm run build` → exit 0 (Next 16.5.3; `/admin/personalizar`, `/web/[sede]` y subrutas compiladas; `ƒ Proxy (Middleware)` intacto).
- **Migración:** `prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql` añade columnas nullable, índice y FK `ON DELETE CASCADE ON UPDATE CASCADE`; sin backfill (las imágenes existentes quedan con `sedeId NULL` = globales). No se tocaron `docker-compose.yml`, `Dockerfile` ni `scripts/start.sh`; al reconstruir (`docker compose up -d --build`) `scripts/start.sh` aplica `prisma migrate deploy && prisma generate`.
- **Archivos nuevos:** `src/features/site/domain/sede-site-settings.ts`, `src/features/site/data/sede-site-settings-repository.ts`, `src/features/site/application/update-sede-site-settings.ts`, `src/features/site/presentation/sede-site-settings-form.tsx`, `src/features/site/presentation/public-site-chrome.tsx`, la migración nueva y los cinco tests nuevos (`sede-site-settings.test.ts`, `sede-site-settings-repository.test.ts`, `update-sede-site-settings.test.ts`, `sede-site-settings-form.test.tsx`, `public-site-chrome.test.tsx`).
- **Archivos modificados de producción:** `prisma/schema.prisma`; `src/features/auth/domain/permission-matrix.ts`; `src/features/site/{domain/site-image.ts, domain/public-site.ts, data/site-image-repository.ts, data/public-site-repository.ts, application/upload-site-image.ts, application/update-site-image.ts, application/delete-site-image.ts, application/reorder-site-images.ts, application/get-public-site.ts, actions/site-settings-action.ts, actions/site-image-actions.ts, presentation/site-images-manager.tsx, presentation/site-image-slot.tsx, presentation/site-settings-form.tsx}`; `src/features/sedes/data/sede-repository.ts` (solo `deleteEligible`); `src/app/(admin)/admin/personalizar/page.tsx`; `src/app/(public)/web/layout.tsx`; `src/app/(public)/web/[sede]/page.tsx` y subpáginas `{blog,eventos,predicas,proyectos,ofrendar}/page.tsx`.
- **Tests de contrato actualizados (sin debilitar aserciones):** los listados en `T-240`; además, **cambio declarado por motivo técnico** de contrato `PublicSede` (campos nuevos requeridos): se añadieron solo los tres campos nullable a los fixtures de sede en `src/features/blog/application/__tests__/get-published-{post,posts}.test.ts`, `src/features/events/application/__tests__/get-{event-by-slug,upcoming-events}.test.ts`, `src/features/projects/application/__tests__/public-project-use-cases.test.ts`, `src/features/sermons/application/__tests__/get-published-{sermon,sermons}.test.ts`; y **motivo técnico** en `src/features/sedes/application/__tests__/sede-deletion-reflection.test.ts` (el fake Prisma añade `siteImage.count` porque `deleteEligible` ahora cuenta esa dependencia).
- **Limitaciones honestas:** sin navegador ni daemon Docker en el entorno no se ejecutó la migración contra PostgreSQL/RustFS reales ni se inspeccionó visualmente 320/768/1440 px o ambos temas; la verificación es por tests, build y validación de schema. La migración se contrastó con el SQL exacto de la sección 1; `prisma migrate deploy` se aplicará al reconstruir el contenedor.

### Notas de honestidad para el implementador/revisor

- **Estado real vs. memoria histórica:** `D-071`/`D-073` describían `manageSettings` en ADMIN/PASTOR y `SiteImage.sedeId` como parte de F-12, pero el árbol actual no los contiene (ni `docs/features/012-*`); esta historia los implementa desde cero y actualiza los tests que afirmaban lo contrario (`permission-matrix.test.ts`, `authorization-service.test.ts`, `personalizar/page.test.tsx`, acciones/casos de uso de `site`). Ninguna aserción se debilita: se cambia al contrato explícito de la historia (Global solo superadmin; sede propia para ADMIN/PASTOR; `VIEWER` sin permiso).
- **Cambio de contrato declarado:** `getSiteImageGalleries`, los casos de uso de imágenes y `PublicSede`/`PublicSedeSite` amplían firmas/campos; los tests de contrato listados se actualizan para reflejarlo.
- **Sin migración destructiva:** no se borran ni mueven filas; las imágenes existentes quedan globales y las sedes sin textos nuevos muestran lo mismo que hoy.
- La migración se aplica automáticamente al arrancar el contenedor (`scripts/start.sh` → `prisma migrate deploy && prisma generate`); para incluir el nuevo archivo en la imagen hay que reconstruir (`docker compose up -d --build`). No se modifican archivos de Docker.
- `F-LEGAL — Privacidad, términos, consentimientos y publicación` sigue siendo la última funcionalidad y no bloquea esta historia.
