# F-22 — Recuperación automática de una migración fallida al arrancar en Docker

- **Estado:** **`US-058` implementada el 2026-12-26, pendiente de revisión** (`T-241`…`T-244`; compuertas reales en verde; no aprobada por el implementador).
- **Numeración comprobada (2026-12-26):** última historia usada `US-057` (`docs/features/021-personalizacion-por-sede.md`), última tarea `T-240`, última decisión `D-113`, último documento de feature `021`. Esta historia usa `US-058`, `T-241`…`T-244` y `D-114`. Último supuesto `Q-029`; se añade `Q-030` como limitación operativa documentada.
- **Objetivo:** que un `docker compose up -d --build` (sin ningún paso manual, sin `psql` ni `docker exec`) recupere una base de datos PostgreSQL que quedó bloqueada por una migración fallida (`P3009`) y deje de reiniciar el contenedor `app`; además, que la migración `20261226000000_site_personalization_per_sede` pueda re-ejecutarse con seguridad sobre una BD parcialmente aplicada y que el arranque nunca ignore errores en silencio.
- **Alcance:** `prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql` (hacerla idempotente), `scripts/start.sh` (recuperación acotada de P3009), tests nuevos en `src/test/infrastructure/`, este documento y `memory.md`. **Sin dependencias nuevas, sin cambios de schema Prisma, sin tocar `Dockerfile`, `docker-compose.yml`, otras migraciones ni código de aplicación.** `F-LEGAL` permanece última y no bloquea.

## Diagnóstico de producción (solo lectura, 2026-12-26)

- El contenedor `app` entra en bucle de reinicio. Log:
  ```
  Error: P3009
  migrate found failed migrations in the target database, new migrations will not be applied.
  The `20261226000000_site_personalization_per_sede` migration started at 2026-12-26 19:07:53 UTC failed
  ```
- Error original guardado en `_prisma_migrations`: `Database error code: 42701 — ERROR: column "sedeId" of relation "SiteImage" already exists`.
- **Causa:** la BD de producción tiene aplicadas DOS migraciones que ya no existen en el repo (`20261223000001_add_site_custom_blocks`, `20261223000002_add_sede_site_images`, restos perdidos de F-12), que ya crearon `SiteImage.sedeId`, el índice `SiteImage_sedeId_slot_position_idx` y la FK `SiteImage_sedeId_fkey` (y tablas `SitePageConfig`/`SiteCustomBlock`). La migración nueva intenta `ALTER TABLE "SiteImage" ADD COLUMN "sedeId"` (sin `IF NOT EXISTS`) y falla en la primera sentencia; por eso las columnas `Sede.siteTitle`/`contactEmail`/`phone` NO se crearon.
- **Estado verificado de la BD:** `SiteImage.sedeId` ✅, índice ✅, FK ✅; `Sede.siteTitle`/`contactEmail`/`phone` ❌ (faltan). La migración está marcada como fallida en `_prisma_migrations` (`applied_steps_count = 0`, `finished_at` null). No se ha hecho ninguna reparación manual.
- **Estado del repo verificado:** `scripts/start.sh` es el `CMD` del `Dockerfile` (`["sh", "./scripts/start.sh"]`, `set -e`); `docker-compose.yml` no lo sobrescribe; `prisma/schema.prisma` ya declara `SiteImage.sedeId`/`sede`/índice y `Sede.siteTitle/contactEmail/phone`; `src/test/infrastructure/` **no existe** (en `src/test/` solo hay `setup.ts`, `use-server-exports.test.ts` y `redesign/`), por lo que `container-startup.test.ts` se crea de nuevo.

## Decisiones de diseño (`D-114`)

### 1. Migración idempotente (no destructiva)

`prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql` conserva exactamente el mismo efecto en una BD limpia (columnas nullable, índice y FK `ON DELETE CASCADE ON UPDATE CASCADE`), sin backfill, pero cada operación tolera que el objeto ya exista:

```sql
-- AlterTable
ALTER TABLE "SiteImage" ADD COLUMN IF NOT EXISTS "sedeId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SiteImage_sedeId_slot_position_idx" ON "SiteImage"("sedeId", "slot", "position");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SiteImage_sedeId_fkey'
  ) THEN
    ALTER TABLE "SiteImage" ADD CONSTRAINT "SiteImage_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

-- AlterTable
ALTER TABLE "Sede" ADD COLUMN IF NOT EXISTS "siteTitle" TEXT,
ADD COLUMN IF NOT EXISTS "contactEmail" TEXT,
ADD COLUMN IF NOT EXISTS "phone" TEXT;
```

- PostgreSQL 16 (imagen `postgres:16-alpine`) soporta `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS` y bloques `DO $$ … $$;`.
- Sobre la BD de producción: omite `sedeId`, índice y FK ya existentes y crea las tres columnas faltantes de `Sede`; no lanza `42701`.
- Sobre una BD limpia o una instalación nueva: crea todos los objetos igual que antes.
- No hay `UPDATE`/`DELETE`/`DROP` ni backfill: las imágenes existentes siguen con `sedeId NULL` (globales).

### 2. Recuperación en `scripts/start.sh`: migración fallida conocida, fail-fast

Se elige la opción **más simple, segura y testeable**: recuperar explícitamente la migración fallida conocida `20261226000000_site_personalization_per_sede`, solo tras un primer `migrate deploy` fallido, y **sin ignorar errores**:

```sh
#!/bin/sh
set -e

echo "[OpenChurch] Aplicando migraciones de PostgreSQL…"
if ! npx prisma migrate deploy; then
  echo "[OpenChurch] migrate deploy falló; marcando como revertida la migración fallida conocida 20261226000000_site_personalization_per_sede y reintentando…"
  npx prisma migrate resolve --rolled-back 20261226000000_site_personalization_per_sede
  echo "[OpenChurch] Reintentando migraciones de PostgreSQL…"
  npx prisma migrate deploy
fi

echo "[OpenChurch] Generando el cliente de Prisma…"
npx prisma generate

echo "[OpenChurch] Iniciando la aplicación en el puerto ${PORT:-3000}…"
exec npm run start
```

Comportamiento por escenario (con `set -e` activo):

| Escenario | Comportamiento |
|---|---|
| BD sana (`migrate deploy` OK a la primera) | No llama a `migrate resolve`; sigue `prisma generate` → `exec npm run start` (idéntico a hoy). |
| Instalación nueva (BD vacía, `migrate deploy` aplica todas) | Igual que el caso sano: sin `resolve`, `generate`, `start`. |
| BD con la migración fallida P3009 | Primer `deploy` falla → `prisma migrate resolve --rolled-back 20261226000000_site_personalization_per_sede` marca la fila fallida como revertida → segundo `deploy` re-aplica el archivo idempotente (añade las columnas de `Sede`) → `generate` → `start`. |
| Vuelve a fallar el segundo `deploy` | `set -e` corta con exit ≠ 0; no ejecuta `generate` ni `npm run start`. |
| Falla `prisma migrate resolve` (p. ej. otra migración fallida, ya aplicada, BD caída) | `set -e` corta inmediatamente con exit ≠ 0 y el error real de Prisma; no hay `\|\| true`, ni reintento, ni `generate`/`start` silenciosos. |
| Falla `prisma generate` | `set -e` corta con exit ≠ 0; no arranca Next. |

- **Por qué no detección genérica de cualquier migración fallida:** implicaría parsear la salida de `P3009` (texto no contractual, stderr, posiblemente varias filas) o consultar `_prisma_migrations` con `node`/Prisma Client antes de `generate`; además marcar automáticamente como revertida cualquier migración fallida es más arriesgado si quedó parcialmente aplicada. En la imagen `node:slim` no hay `psql`, y aunque existe `npx prisma`, no imprime resultados de `SELECT`. La recuperación acotada a la migración conocida (cuya idempotencia está garantizada) es más segura; cualquier otra falla permanece visible y ruidosa (fail-fast). Queda como limitación operativa en `Q-030`.
- **Sin atajos peligrosos:** no se usa `migrate dev`, `migrate reset`, `db push`, `--accept-data-loss`, `set +e`, `|| true` ni se ocultan errores. Tampoco se toca `Dockerfile`, `docker-compose.yml` ni el orden `deploy` → `generate` → `exec npm run start`.

### 3. Checksum y fila fallida (verificado en documentación de Prisma)

- `prisma migrate resolve --rolled-back <nombre>` **solo actualiza `_prisma_migrations`** (marca la fila fallida como revertida); no deshace DDL. En PostgreSQL cada `migration.sql` corre en transacción, y esta migración falló en su primera sentencia (`42701`), así que no dejó cambios propios; los objetos existentes vienen de las migraciones huérfanas.
- Editar el SQL de una migración **que nunca se aplicó con éxito** es el procedimiento documentado por Prisma («Failed migration → Option 1: mark as rolled back, fix the migration, re-deploy»). Al re-desplegar se aplica el archivo idempotente y se registra una nueva fila con el checksum nuevo; la fila antigua queda con `rolled_back_at`.
- **Efecto esperado:** Prisma puede mostrar un `WARNING The following migrations have been modified since they were applied: 20261226000000_site_personalization_per_sede` por la fila antigua revertida (comportamiento conocido de Prisma, issue #9829). Es un aviso benigno que no falla el deploy; no hay que borrar filas de `_prisma_migrations`. Documentarlo en el log/README solo si el implementador lo considera útil; no requiere cambios adicionales.

### 4. Migraciones huérfanas en la BD: deuda documentada, no se resuelve aquí

- `20261223000001_add_site_custom_blocks` y `20261223000002_add_sede_site_images` siguen aplicadas en `_prisma_migrations` sin archivo en `prisma/migrations/`. **`prisma migrate deploy` no falla por ello**: solo aplica migraciones locales pendientes según `_prisma_migrations`; no compara ausencias ni busca drift (eso es `migrate dev`/`migrate status`). Por eso `start.sh` no debe llamar a `migrate status` (que sí reportaría divergencia y saldría con código 1).
- No se crean archivos para «resucitar» esas migraciones ni se borran filas: queda como **deuda documentada** para una historia futura si el usuario quiere alinear el historial. El efecto de tablas huérfanas (`SitePageConfig`, `SiteCustomBlock`) no lo usa el código actual y no bloquea esta historia.
- **Verificación no realizada en vivo:** sin daemon Docker/PostgreSQL accesible en este entorno de planificación no se ejecutó `docker compose up -d --build`; la evidencia es el diagnóstico de producción reportado, la documentación de Prisma y los tests de ejecución con stubs. La comprobación final real es el `docker compose up -d --build` del usuario en su VPS.

## Plan técnico breve

- **Infraestructura de arranque:** `Dockerfile` (`runner`) copia `prisma/` y `scripts/` y fija `CMD ["sh", "./scripts/start.sh"]`; `docker-compose.yml` no sobrescribe `command`/`entrypoint`; `scripts/start.sh` usa `/bin/sh` con `set -e`, `npx prisma migrate deploy` (con recuperación acotada), `npx prisma generate` y `exec npm run start`. No hay cambios en Docker.
- **Datos:** solo se hace idempotente la migración existente; `prisma/schema.prisma` no cambia. Patrón: migraciones SQL incrementales y re-ejecutables (guardas `IF NOT EXISTS` / `DO $$` sobre catálogo) sin tocar datos.
- **Tests:** dos archivos nuevos bajo `src/test/infrastructure/`:
  - `container-startup.test.ts`: contrato estático (Dockerfile/Compose/start.sh) + ejecución real de `scripts/start.sh` mediante `sh` con stubs temporales de `npx`/`npm` en `PATH` (registran argumentos y simulan códigos de salida). No requieren Docker ni PostgreSQL.
  - `migration-idempotency.test.ts`: lee `migration.sql` y verifica guardas idempotentes, FK con `DO $$`, mismas columnas/índice que el schema y ausencia de backfill/operaciones destructivas.

---

## `US-058` — Recuperar automáticamente la migración fallida de personalización por sede y aplicar migraciones al reconstruir en Docker

> **Como** administrador del VPS que despliega OpenChurch con Docker, **quiero** que al reconstruir y arrancar el contenedor la app recupere sola la base de datos con la migración fallida (`P3009`) y aplique las migraciones pendientes, **para** que la aplicación arranque sin bucle de reinicio ni comandos manuales (`psql`/`docker exec`).

- **Estado:** `[x]` Implementada el 2026-12-26, pendiente de revisión (no aprobada por el implementador).
- **Usabilidad al terminar:**
  - El usuario ejecuta `docker compose up -d --build` y, sin más pasos, el contenedor `app` deja de reiniciarse: la migración fallida se marca como revertida, se re-aplica el SQL idempotente (quedan creadas `Sede.siteTitle`, `contactEmail` y `phone`; no falla por `SiteImage.sedeId`/índice/FK ya existentes), se genera Prisma Client y arranca Next.
  - En una BD sana o en una instalación nueva no cambia nada: no se llama a `migrate resolve` y el arranque sigue `migrate deploy` → `generate` → `npm run start`.
  - Si la recuperación no funciona (segundo `deploy` o `resolve` fallan), el contenedor sale con error visible en logs (no arranca con schema incompleto ni oculta el fallo).
  - El repositorio incorpora tests reales de arranque con stubs y de idempotencia de la migración.

### Criterios de aceptación

1. **Migración idempotente**
   - **Dado** `prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql`, **cuando** se inspecciona, **entonces** contiene `ALTER TABLE "SiteImage" ADD COLUMN IF NOT EXISTS "sedeId" TEXT;`, `CREATE INDEX IF NOT EXISTS "SiteImage_sedeId_slot_position_idx" ON "SiteImage"("sedeId", "slot", "position");`, un bloque `DO $$ … $$;` que solo añade `CONSTRAINT "SiteImage_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE CASCADE ON UPDATE CASCADE` si no existe `pg_constraint.conname = 'SiteImage_sedeId_fkey'`, y `ALTER TABLE "Sede" ADD COLUMN IF NOT EXISTS` para `siteTitle`, `contactEmail` y `phone` (todas TEXT nullable); no contiene `UPDATE`, `DELETE`, `DROP`, `TRUNCATE` ni backfill.
   - **Dado** una BD vacía, **cuando** se aplican todas las migraciones, **entonces** `SiteImage.sedeId`, el índice y la FK (con `ON DELETE CASCADE ON UPDATE CASCADE`) y las tres columnas de `Sede` existen con el mismo efecto que la migración original.
   - **Dado** la BD de producción descrita (con `SiteImage.sedeId`, índice y FK ya creados por las migraciones huérfanas, y `Sede.siteTitle/contactEmail/phone` ausentes), **cuando** se ejecuta el SQL idempotente, **entonces** no se lanza `42701`/duplicado, los objetos existentes se conservan y se crean las tres columnas de `Sede`; las `SiteImage` existentes quedan con `sedeId NULL`.
   - **Dado** que la migración fallida nunca se aplicó con éxito, **cuando** se edita su archivo y se resuelve como revertida, **entonces** Prisma re-aplica el archivo y registra nueva fila con nuevo checksum; un eventual warning de migración modificada (fila revertida antigua) no hace fallar `migrate deploy`.

2. **Recuperación automática en `scripts/start.sh`**
   - **Dado** un primer `npx prisma migrate deploy` exitoso (BD sana o nueva), **cuando** se ejecuta `sh scripts/start.sh`, **entonces** la secuencia es `npx prisma migrate deploy` → `npx prisma generate` → `exec npm run start`, sin llamar a `migrate resolve`, y termina con código 0.
   - **Dado** que el primer `migrate deploy` falla, **cuando** se ejecuta `scripts/start.sh`, **entonces** registra el aviso, ejecuta `npx prisma migrate resolve --rolled-back 20261226000000_site_personalization_per_sede`, reintenta `npx prisma migrate deploy`; si este segundo tiene éxito, continúa con `npx prisma generate` y `exec npm run start` y termina con código 0.
   - **Dado** que el primer `deploy` falla y el segundo `deploy` también falla, **cuando** termina `scripts/start.sh`, **entonces** el código de salida es distinto de 0 y NO se ejecutan `prisma generate` ni `npm run start`.
   - **Dado** que el primer `deploy` falla y `prisma migrate resolve --rolled-back` falla, **cuando** termina `scripts/start.sh`, **entonces** el código de salida es distinto de 0, no se reintenta `migrate deploy` ni se ejecutan `generate`/`npm run start` (sin `|| true`, sin `set +e`, sin continuar en silencio).
   - **Dado** el script y la infraestructura, **cuando** se revisan, **entonces** `scripts/start.sh` conserva `#!/bin/sh` y `set -e`; usa `npx prisma migrate deploy`, `npx prisma migrate resolve --rolled-back 20261226000000_site_personalization_per_sede`, `npx prisma generate` y `exec npm run start`; no contiene `migrate dev`, `migrate reset`, `db push`, `--accept-data-loss`, `set +e` ni `|| true`; `Dockerfile` copia `prisma/` y `scripts/` con `chmod +x` y `CMD ["sh", "./scripts/start.sh"]`; `docker-compose.yml` no define `command`/`entrypoint` para `app`. Ningún archivo de Docker se modifica.

3. **Migraciones huérfanas (documentado, sin cambios)**
   - **Dado** el historial con `20261223000001_add_site_custom_blocks` y `20261223000002_add_sede_site_images` aplicadas sin archivo local, **cuando** se razona el arranque, **entonces** `start.sh` no llama a `migrate status` (que sí reportaría divergencia) y `migrate deploy` no falla por ausencias; no se crean archivos para esas migraciones ni se borran filas; queda registrado como deuda en este documento y en `memory.md`.

4. **Tests reales, sin manipulación**
   - **Dado** `src/test/infrastructure/container-startup.test.ts`, **cuando** se ejecuta, **entonces** cubre el contrato estático (Dockerfile/Compose/`start.sh`/ausencia de comandos prohibidos) y ejecuta realmente `scripts/start.sh` con stubs temporales de `npx`/`npm` en `PATH` (sin tocar el `npx`/`npm` reales) en los cuatro escenarios: (a) secuencia normal, (b) primer deploy falla → `resolve --rolled-back 20261226000000_site_personalization_per_sede` → segundo deploy OK → `generate` → `npm run start`, (c) ambos deploys fallan → exit ≠ 0 sin `generate`/`npm run start`, (d) `resolve` falla → exit ≠ 0 sin segundo deploy ni `generate`/`npm run start`.
   - **Dado** `src/test/infrastructure/migration-idempotency.test.ts`, **cuando** se ejecuta, **entonces** verifica las guardas `IF NOT EXISTS`/`DO $$`/`pg_constraint`, la FK con `ON DELETE CASCADE ON UPDATE CASCADE`, las tres columnas `TEXT` de `Sede`, la ausencia de backfill/DROP/DELETE y que el SQL compila como texto esperado (`sh -n` no aplica; la comprobación es de contenido/estructura).
   - **Dado** el repositorio, **cuando** se ejecutan `npx vitest run src/test/infrastructure`, `npm run test`, `npm run lint`, `npm run typecheck` y `npm run build`, **entonces** todo queda en verde sin eliminar, omitir ni debilitar tests existentes.

5. **Alcance, documentación y honestidad**
   - **Dado** el diff final, **entonces** solo se modifican/crean los archivos permitidos abajo; no se tocan `Dockerfile`, `docker-compose.yml`, `prisma/schema.prisma`, otras migraciones, `revalidate-cms.ts`, `shell/**`, `site/**`, `proxy.ts`, `package.json`/lock, dependencias ni código de aplicación; sin `git commit`.
   - **Dado** que no hay daemon Docker/PostgreSQL en el entorno de desarrollo, **cuando** se documente la verificación, **entonces** se declarará la limitación honestamente: los tests prueban la secuencia y el SQL por contrato/ejecución con stubs; la comprobación en vivo es `docker compose up -d --build` del usuario en su VPS. No se afirma haber restaurado la BD de producción.

### Tareas

- `[x]` **`T-241`** — Hacer idempotente `prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql` con el SQL exacto de la sección 1 de `D-114` (`ADD COLUMN IF NOT EXISTS` para `SiteImage.sedeId` y las tres columnas de `Sede`, `CREATE INDEX IF NOT EXISTS`, FK dentro de `DO $$ … IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SiteImage_sedeId_fkey') … END $$;`), mismo efecto en BD limpia, sin backfill ni operaciones destructivas. No tocar `prisma/schema.prisma` ni otras migraciones.
- `[x]` **`T-242`** — Actualizar `scripts/start.sh` con la recuperación acotada de `D-114`: `if ! npx prisma migrate deploy; then` → log claro → `npx prisma migrate resolve --rolled-back 20261226000000_site_personalization_per_sede` → log → segundo `npx prisma migrate deploy`; luego `npx prisma generate` y `exec npm run start`. Conservar `#!/bin/sh` y `set -e`; sin `|| true`, sin `set +e`, sin `migrate dev`/`reset`/`db push`/`--accept-data-loss`. No tocar `Dockerfile` ni `docker-compose.yml`.
- `[x]` **`T-243`** — Crear los tests nuevos en `src/test/infrastructure/`:
  - `container-startup.test.ts`: contrato estático de Dockerfile/Compose/`start.sh` (incluida ausencia de comandos/patrones prohibidos y `sh -n` si aplica) + ejecución real de `scripts/start.sh` con stubs temporales de `npx` y `npm` en `PATH` y registro de invocaciones, cubriendo (a) secuencia normal, (b) primer fallo de deploy → resolve con el nombre exacto → segundo deploy OK → generate → start, (c) doble fallo de deploy → exit ≠ 0 sin generate/start, (d) fallo de resolve → exit ≠ 0 sin segundo deploy ni generate/start. Limpiar los directorios temporales.
  - `migration-idempotency.test.ts`: verificar el contenido/estructura idempotente de `migration.sql` (guardas, FK en `DO $$`, columnas `Sede` nullable TEXT, ausencia de backfill/DROP/DELETE) y la correspondencia con los campos de `prisma/schema.prisma`.
- `[x]` **`T-244`** — Ejecutar las compuertas reales (`npx vitest run src/test/infrastructure`, `npm run test`, `npm run lint`, `npm run typecheck`, `npm run build`, y `sh -n scripts/start.sh` si está disponible), registrar comandos y resultados reales en este documento y en `memory.md`, actualizar estado de `US-058`/roadmap `F-22`/`D-114`/`Q-030` y la bitácora, y confirmar con `git diff --stat` que solo se tocaron los archivos permitidos. Sin `git commit`. Si aparece un defecto real fuera del alcance previsto, detenerse y reportar sin ampliar archivos permitidos.

### Archivos permitidos/esperados

- **Migración (modificada):**
  - `prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql`
- **Infraestructura de arranque (modificada):**
  - `scripts/start.sh`
- **Tests nuevos:**
  - `src/test/infrastructure/container-startup.test.ts`
  - `src/test/infrastructure/migration-idempotency.test.ts`
- **Documentación:**
  - `docs/features/022-recuperacion-migracion-fallida-docker.md` (este documento)
  - `memory.md`
- **Prohibido tocar:** `Dockerfile`, `docker-compose.yml` (salvo defecto demostrado que lo haga imprescindible; no se prevé), `prisma/schema.prisma`, cualquier otra migración o directorio de `prisma/migrations/`, migraciones huérfanas/archivos nuevos para `20261223000001`/`20261223000002`, `src/lib/cache/revalidate-cms.ts`, `src/features/shell/**`, `src/features/site/**`, `src/app/**`, `src/proxy.ts`, `package.json`/`package-lock.json`, dependencias, `.env*`, tests ajenos, `docs/features/0*` históricos; sin `git commit`.

### Entrega e implementación (2026-12-26)

- **Estado:** `US-058` implementada, **pendiente de revisión** (la aprobación corresponde al revisor; el implementador no se auto-aprueba).
- **`T-241`:** `prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql` reescrito con el SQL idempotente y no destructivo de `D-114` (`ADD COLUMN IF NOT EXISTS` en `SiteImage.sedeId` y en `Sede.siteTitle`/`contactEmail`/`phone`, `CREATE INDEX IF NOT EXISTS`, FK dentro de `DO $$ … IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SiteImage_sedeId_fkey') … END $$;`), mismo efecto en BD limpia, sin backfill ni `UPDATE`/`DELETE`/`DROP`/`TRUNCATE`. No se tocó `prisma/schema.prisma` ni otras migraciones.
- **`T-242`:** `scripts/start.sh` mantiene `#!/bin/sh` y `set -e` y añade la recuperación acotada: si `npx prisma migrate deploy` falla, registra un aviso claro, ejecuta `npx prisma migrate resolve --rolled-back 20261226000000_site_personalization_per_sede`, reintenta `npx prisma migrate deploy` y continúa con `npx prisma generate` y `exec npm run start`. Sin `|| true`, `set +e`, `migrate dev`, `migrate reset`, `db push`, `--accept-data-loss` ni `migrate status`. No se tocaron `Dockerfile` ni `docker-compose.yml`.
- **`T-243`:** nuevos `src/test/infrastructure/container-startup.test.ts` (9 tests: contrato estático de `Dockerfile`, `docker-compose.yml` y `scripts/start.sh` con `sh -n` y ausencia de comandos prohibidos; ejecución real de `sh scripts/start.sh` con stubs temporales de `npx`/`npm` en `PATH` para —a— secuencia normal, —b— fallo→resolve del nombre exacto→reintento OK→generate→start, —c— doble fallo de deploy→exit ≠ 0 sin generate/start, —d— fallo de resolve→exit ≠ 0 sin segundo deploy ni generate/start) y `migration-idempotency.test.ts` (6 tests: guardas `IF NOT EXISTS`/`DO $$`/`pg_constraint`, FK con `ON DELETE CASCADE ON UPDATE CASCADE`, tres columnas `TEXT` de `Sede`, ausencia de backfill/operaciones destructivas, correspondencia con `prisma/schema.prisma` y nombre de migración compartido con `start.sh`).
- **`T-244` / comandos reales ejecutados:**
  - `npx vitest run src/test/infrastructure` → **2 archivos / 15 tests en verde** (`Duration 1.33s`).
  - `npm run test` → **260 archivos / 1435 tests en verde** (`Duration 368.51s`).
  - `npm run lint` → exit 0.
  - `npm run typecheck` → exit 0.
  - `sh -n scripts/start.sh` → exit 0.
  - `npm run build` → exit 0 (Next 16.5.3, `✓ Compiled successfully in 3.0s`, `Finished TypeScript in 11.4s`, `ƒ Proxy (Middleware)` intacto).
- **Archivos tocados:** modificados `prisma/migrations/20261226000000_site_personalization_per_sede/migration.sql`, `scripts/start.sh`, `docs/features/022-recuperacion-migracion-fallida-docker.md` y `memory.md`; creados `src/test/infrastructure/container-startup.test.ts` y `src/test/infrastructure/migration-idempotency.test.ts`. Sin `git commit`.
- **Cómo usarlo:** reconstruir y arrancar con `docker compose up -d --build`. En una BD con `P3009` de esta migración, el contenedor `app` marca la fila como revertida, re-aplica el SQL idempotente (crea `Sede.siteTitle`, `contactEmail`, `phone`; tolera `SiteImage.sedeId`/índice/FK ya existentes), genera Prisma Client y arranca Next sin bucle de reinicio. En BD sana o nueva el arranque es idéntico al anterior sin llamar a `migrate resolve`.
- **Limitaciones honestas:** no hay daemon Docker/PostgreSQL en este entorno, así que no se ejecutó `docker compose up -d --build` ni el SQL contra un PostgreSQL real; la evidencia es la ejecución real de `start.sh` con stubs, el contrato estático y el contenido SQL. La comprobación en vivo queda para el usuario en su VPS. Las migraciones huérfanas `20261223000001_add_site_custom_blocks` y `20261223000002_add_sede_site_images` siguen aplicadas en la BD sin archivo local y **no se crearon archivos para ellas**; quedan como deuda documentada (`Q-030`). Un eventual warning de checksum por la fila revertida antigua es benigno y esperado.

### Referencias

- Diagnóstico de producción y log `P3009`/`42701` aportados por el usuario (sección «Diagnóstico de producción»).
- Documentación de Prisma (v6.19.3 instalado; contrastada con la referencia de CLI/Prisma Migrate): `migrate deploy` aplica solo migraciones pendientes del directorio y no busca drift; `migrate resolve --rolled-back <nombre>` solo marca la fila fallida en `_prisma_migrations`; flujo recomendado para migración fallida: resolver rolled-back, corregir SQL y re-desplegar; `migrate status` sí falla por divergencia/ausencias y no se usa en `start.sh`; warning de migración modificada (fila antigua revertida) documentado en issue #9829 de Prisma.
- `AGENTS.md`: stack Next.js + Prisma + PostgreSQL; Docker con `scripts/start.sh`; reglas de alcance estricto y tests honestos; `F-LEGAL` siempre al final.
- `docs/features/021-personalizacion-por-sede.md`: migración `20261226000000_site_personalization_per_sede` y estado de producción relacionado.
- `docs/features/017-cierre-setup-panel-y-archivos.md` y `memory.md`: `src/test/infrastructure/` no existía; `container-startup.test.ts` ausente desde `US-035`.

### Supuestos registrados (`Q-030`)

- **`Q-030` (US-058):** la recuperación automática de `start.sh` solo revierte la migración fallida conocida `20261226000000_site_personalization_per_sede`; cualquier otra migración fallida hace salir al script con error y logs visibles (fail-fast, sin auto-revertir genéricamente). Si el usuario quiere recuperación genérica para futuras migraciones, se decidirá en otra historia. Las migraciones huérfanas aplicadas en la BD (`20261223000001_add_site_custom_blocks`, `20261223000002_add_sede_site_images`) quedan como deuda documentada sin resolver en esta historia.

### Notas de honestidad para el implementador/revisor

- Esta planificación es solo documental (solo lectura de código; creado este documento y actualizada `memory.md`); no se tocó `migration.sql`, `scripts/start.sh`, `Dockerfile`, `docker-compose.yml`, `prisma/schema.prisma`, tests ni código.
- No se ejecutó la suite ni Docker en esta fase de planificación; los comandos reales deben quedar registrados por el implementador en la sección de verificación que añada a este documento.
- Si en la ejecución real el warning de checksum aparece y el deploy sigue en verde, documentarlo como comportamiento esperado (no borrar filas de `_prisma_migrations`). Si `prisma migrate deploy` fallara por las migraciones huérfanas (contradiciendo la documentación), detenerse y reportar con el log literal sin ampliar alcance.
- `F-LEGAL — Privacidad, términos, consentimientos y publicación` sigue siendo la última funcionalidad y no bloquea nada.
