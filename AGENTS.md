# AGENTS.md — OpenChurch

## Proyecto
CMS para iglesias **instalable en un VPS propio** (autohospedaje) con **PostgreSQL + RustFS en contenedores Docker**. Cubre blog, prédicas con audio, eventos, proyectos, donaciones por **número de cuenta bancaria** (sin pasarelas), roles y permisos, y múltiples sedes. Es **web-first**; se prevé una futura app Flutter, por lo que las reglas de negocio viven fuera de los componentes de UI.

## Estilo y referencias
- **Estilo visual:** Hearth — Ekklesia CMS: Fraunces + DM Sans, fondo `#FAF4EB`, superficies `#FFFDF9`, primary `#2E4A70`, secondary `#DEAD55`, tertiary `#A46D53`, bordos hairline `#DFD9D0`, radios 8/12px, motion `150ms ease-out`, sin sombras pesadas ni `backdrop-blur`.
- **Referencias:** `docs/pantatallas/hearth_ekklesia_cms_design_system.md` y los `code.html` de `docs/pantatallas/`.
- **Marca en UI:** **OpenChurch** (“Ekklesia CMS” en los stickers es solo referencia visual, `D-004`).
- **Idioma:** identificadores y código en inglés; textos de UI y documentación en español cálido y respetuoso.

## Stack y arquitectura
- **Stack:** Next.js (App Router) + TypeScript, web; Tailwind CSS con tokens Hearth; **Prisma** como ORM (`prisma` en dev, `@prisma/client` en runtime — autorizado en `Q-008`); **PostgreSQL** para datos estructurados y **RustFS** (object storage S3-compatible) para binarios.
- **Persistencia (`D-012`, `D-013` revisada):** PostgreSQL es la única fuente de verdad de datos estructurados, incluido `app_settings.installed`. Los binarios (logo, portadas, audios, imágenes de proyectos) viven **en RustFS**; la BD guarda `objectKey`, MIME y tamaño. No hay `data/uploads/` ni `BYTEA`.
- **Infraestructura:** `docker-compose.yml` con servicios `postgres` y `rustfs`; `.env.example` con `DATABASE_URL`, `RUSTFS_ENDPOINT`, `RUSTFS_BUCKET`, `RUSTFS_ACCESS_KEY_ID`, `RUSTFS_SECRET_ACCESS_KEY`, `RUSTFS_REGION` y, para invitaciones, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (SMTP opcional: si falta, se entrega el enlace copiable). Arranque: `prisma migrate deploy && prisma generate` antes de levantar la app.
- **Arquitectura:** Feature-first + capas. `src/app` solo compone rutas; lógica en `src/features/<slug>/{domain,data,application,presentation,actions}`. Repositorios Prisma con filtros de ámbito (`sede_id = NULL` = global; eventos usan relación muchos-a-muchos con sedes). `FileStorageRepository` (puerto) + adaptador RustFS/S3. Sin lógica de negocio en React, sin `any`.
- **Patrones:** Repository/Service, casos de uso, mapper DTO ↔ dominio, `$transaction` de Prisma para escrituras atómicas, `AuthorizationService.can(user, action, scope)` comprobado en servidor, errores explícitos.
- **Rutas (`D-015`, `Q-009` confirmado):** `/` → `/web` (sitio global) tras instalar; `/web/[sede]` sitio por sede (slug dinámico, sin ruta literal `/web/sede`); `/admin/*` dashboard global; `/admin/sedes/[slug]` dashboard por sede.
- **Primer arranque:** `/setup` con guard en `src/proxy.ts` (o `middleware.ts` según versión) y revalidación en servidor. Sin instalar, `/`, `/web/*` y `/admin/*` → `/setup`; instalado, `/setup` → `/admin/panel`. Único superusuario global creado en `/setup`; sin registro público, usuarios por invitación.
- **Dependencias autorizadas:** `prisma`, `@prisma/client`, **`@aws-sdk/client-s3`** (adaptador RustFS/S3: subir objetos, leer con `Range` para audios y borrar), **`nodemailer` y `@types/nodemailer`** (envío de invitaciones por SMTP — autorizado por el usuario), Next.js, React, TypeScript, Tailwind, Vitest + React Testing Library. No hay dependencias pendientes de autorización.

## Comandos de verificación
- Infra: `docker compose up -d`
- BD: `npx prisma migrate deploy`, `npx prisma generate`
- Arrancar: `npm run dev`
- Tests: `npm run test`
- Lint / typecheck / build: `npm run lint`, `npm run typecheck`, `npm run build`

> Confirmar convención `proxy.ts`/`middleware.ts` y versiones con Context7 antes de fijarlas. No inventar comandos: se consolidan al crear `package.json`.

## Reglas de desarrollo
- Vertical slices (`feature-driven`): cada historia entregada queda usable de inmediato (UI + lógica + BD/storage + ruta + tests).
- **Legal Last (`F-LEGAL`)**: al final, nunca bloquea, no se pregunta durante el desarrollo.
- No modificar archivos fuera del alcance de la historia sin motivo técnico declarado.
- Nunca debilitar, saltar ni manipular tests para hacerlos pasar.
- No hacer `git commit` sin autorización explícita.
- Ante cualquier duda, **preguntar**; no inventar decisiones. Los supuestos se registran como `Q-xxx` en `memory.md`.
