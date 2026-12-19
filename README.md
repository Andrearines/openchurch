# OpenChurch

Un CMS para iglesias que puedes instalar en **tu propio VPS**, sin depender de servicios de terceros. Es **web-first** (se prevé una futura app Flutter, por lo que las reglas de negocio viven fuera de la interfaz) y las donaciones se hacen por **número de cuenta bancaria**, sin pasarelas de pago ni cobros en línea.

Todo —base de datos, almacenamiento de archivos y aplicación— corre en contenedores Docker. La interfaz sigue el sistema visual **Hearth**: cálida, sobria y respetuosa, con la marca **OpenChurch**.

---

## Qué incluye

| Funcionalidad | Qué te permite hacer |
|---|---|
| **Instalación guiada** | Asistente de 6 pasos que crea la iglesia, la primera sede, su pastor, el superadministrador y guarda el logo; al terminar ya está todo navegable. |
| **Panel global y por sede** | Resumen e indicadores reales, con ámbito global o de una sede concreta. |
| **Acceso e invitaciones** | Entrada con correo y contraseña; usuarios por invitación (sin registro público), con enlace copiable y correo SMTP opcional. |
| **Roles por sede** | Superadministrador global y roles de sede (administrador, pastor, lector), con permisos comprobados en el servidor. |
| **Multisede** | Varias sedes con su propio sitio, panel, cuentas y eventos, más la versión global; selector de ámbito para moverse entre ellas. |
| **Sitio público** | Página global en `/web` y una por sede en `/web/[sede]`, personalizables desde el panel. |
| **Blog** | Artículos globales o por sede, con borrador → publicado y portada. |
| **Prédicas con audio** | Registro de prédicas con subida de audio y reproductor público con streaming. |
| **Eventos** | Calendario de eventos globales, por sede o compartidos entre varias sedes. |
| **Proyectos** | Proyectos o campañas con checklist editable y avance calculado desde los ítems marcados. |
| **Donaciones** | Cuentas bancarias por sede y formulario público «Ya aporté»: la donación queda pendiente y se confirma desde el panel de la sede, con reportes. |

> **Sobre lo legal:** privacidad, términos y consentimientos (`F-LEGAL`) están **diferidos al cierre final** del proyecto. No bloquean nada de lo ya entregado y no se piden durante el desarrollo.

---

## Stack

- **Next.js 16** (App Router) + **TypeScript**, con **Tailwind CSS** y el design system **Hearth**.
- **Prisma 6** + **PostgreSQL** para los datos estructurados.
- **RustFS** (object storage compatible con S3) para los binarios: logo, portadas, audios e imágenes.
- **nodemailer** para el correo de invitaciones (SMTP opcional).
- **Vitest** + **React Testing Library** para los tests.
- **Docker** y **Docker Compose** para PostgreSQL, RustFS y la aplicación.

---

## Requisitos

En la máquina donde vayas a instalar solo necesitas:

- **Docker**
- **Docker Compose**

No hace falta instalar Node ni ejecutar `npm install` en el equipo: la imagen de la aplicación ya trae todo lo necesario.

---

## Inicio rápido

```bash
docker compose up -d --build
```

Abre **http://localhost:8000** en el navegador. El puerto 8000 del equipo se mapea al 3000 del contenedor.

La primera vez, la app te llevará al asistente de instalación en `/setup`, con 6 pasos en español cálido:

1. **Bienvenida**
2. **Tu iglesia** (nombre, contacto, moneda, zona horaria y logo)
3. **Primera sede**
4. **Pastor de la sede**
5. **Usuario administrador** (el único superusuario global)
6. **Listo**

Al finalizar, `installed` queda activo y entras directamente en **`/admin/panel`**. Desde ahí puedes personalizar el sitio, crear sedes, invitar usuarios y empezar a publicar.

Las **migraciones de PostgreSQL y `prisma generate` corren solas** en el arranque del contenedor, gracias a `scripts/start.sh`; no tienes que ejecutarlas a mano para desplegar.

---

## Configuración opcional de correo

Las invitaciones siempre muestran un **enlace copiable**. Si además quieres que se envíen por correo, añade estas variables en un archivo `.env` junto a `docker-compose.yml` (puedes partir de `.env.example`):

```env
SMTP_HOST=""
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASS=""
SMTP_FROM=""
```

Sin `SMTP_HOST` o `SMTP_FROM`, OpenChurch no intenta enviar correo: muestra el enlace para que lo compartas manualmente. Si el envío falla, la invitación queda pendiente y el enlace sigue disponible.

> **Importante antes de exponer el servicio:** cambia las credenciales por defecto (`POSTGRES_USER`, `POSTGRES_PASSWORD` y las claves de RustFS) por valores propios. Los valores de ejemplo son solo para arrancar en local.

---

## Comandos útiles

Despliegue y operación (en el VPS, con Docker):

```bash
docker compose up -d                  # Levantar/actualizar los contenedores
docker compose logs app --tail=120    # Ver las últimas líneas de la aplicación
```

Los siguientes comandos `npm` son **para desarrollo en local**; el despliegue normal **no los requiere** (el contenedor ya aplica migraciones y genera el cliente de Prisma por sí solo):

```bash
npm run dev             # Servidor de desarrollo
npm run test            # Suite de tests
npm run lint            # Análisis estático (ESLint)
npm run typecheck       # Comprobación de tipos
npm run build           # Build de producción

npx prisma migrate deploy   # Aplicar migraciones a PostgreSQL
npx prisma generate         # Regenerar el cliente de Prisma
```

---

## Arquitectura

Seguimos **feature-first + capas**:

- `src/app` **solo compone rutas**: no contiene lógica de negocio.
- La lógica vive en `src/features/<slug>/{domain,data,application,presentation,actions}`.
- Patrones: repositorio/servicio, casos de uso, mappers DTO ↔ dominio, transacciones de Prisma para escrituras atómicas y errores explícitos. Nada de SQL ni reglas de negocio dentro de componentes de React.

**Datos y archivos:** PostgreSQL es la **única fuente de verdad** de los datos estructurados (incluido si la app está instalada). Los binarios viven en RustFS y en la base de datos solo se guardan su clave (`objectKey`), MIME y tamaño.

**Autorización:** `AuthorizationService.can(user, action, scope)` se comprueba **en el servidor** para toda acción sensible. El ámbito global se representa con `sedeId: null` (por ejemplo, para conteos y administradores).

**Rutas principales:**

- `/admin/*` — panel global de administración.
- `/admin/sedes/[slug]` — panel de una sede concreta.
- `/web` — sitio público global (a lo que va `/` tras instalar).
- `/web/[sede]` — sitio público de una sede.
- `/web/[sede]/ofrendar` — donaciones de esa sede (`/web/ofrendar` es el selector de sedes).

---

## Estructura del repositorio

```text
docs/pantatallas/   Referencias visuales del sistema Hearth
docs/features/      Planes e historias de usuario (US-xxx) por funcionalidad
prisma/             Esquema y migraciones de PostgreSQL
src/features/       Lógica por funcionalidad (dominio, datos, aplicación, UI, acciones)
src/app/            Rutas de Next.js (solo composición)
scripts/start.sh    Arranque del contenedor: migraciones, generate y servidor
```

---

## Estado del proyecto

- **21 historias funcionales entregadas** (`US-001` … `US-021`), correspondientes a `F-01` … `F-09`.
- **552 tests en verde**, con lint, typecheck y build correctos.
- **`F-LEGAL` pendiente** (privacidad, términos y consentimientos): se aborda al final y no bloquea lo ya funcional.

---

## Nota legal y operativa

Antes de publicar en producción:

- Configura **HTTPS** en tu VPS (por ejemplo, con un reverse proxy y certificados).
- Revisa y completa lo relativo a **privacidad y términos** cuando se cierre `F-LEGAL`.
- La aplicación actual **no pide datos fiscales**: solo muestra el número de cuenta bancaria, que se trata como dato público por decisión de diseño.

OpenChurch se entrega tal como está descrito aquí: sin pasarelas de pago, sin cobro en línea y sin funcionalidades que no estén implementadas.
