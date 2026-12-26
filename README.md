# OpenChurch

Un CMS para iglesias que puedes instalar en **tu propio VPS**, sin depender de servicios de terceros. Es **web-first** (se prevé una futura app Flutter, por lo que las reglas de negocio viven fuera de la interfaz) y las donaciones se hacen por **número de cuenta bancaria**, sin pasarelas de pago ni cobros en línea.

Todo —base de datos, almacenamiento de archivos y aplicación— corre en contenedores Docker. La interfaz sigue el sistema visual **Hearth**: cálida, sobria y respetuosa, con la marca **OpenChurch**.

---

## Qué incluye

| Funcionalidad | Qué te permite hacer |
|---|---|
| **Instalación guiada** | Asistente de 6 pasos que crea la iglesia, la primera sede, su pastor, el superadministrador y guarda el logo; al terminar ya está todo navegable. |
| **Panel global y por sede** | Resumen e indicadores reales, con ámbito global o de una sede concreta. |
| **Acceso e invitaciones** | Entrada con correo y contraseña; usuarios por invitación (sin registro público), con enlace copiable y correo con la API de Brevo (opcional). |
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
- **Brevo API HTTP** para el correo de invitaciones (opcional) y **nodemailer** como respaldo SMTP opcional.
- **Vitest** + **React Testing Library** para los tests.
- **Docker** y **Docker Compose** para PostgreSQL, RustFS y la aplicación.

---

## Requisitos

En la máquina donde vayas a instalar solo necesitas:

- **Docker**
- **Docker Compose**

No hace falta instalar Node ni ejecutar `npm install` en el equipo: la imagen de la aplicación ya trae todo lo necesario.

---

## Despliegue en la VM (producción)

El despliegue se hace **dentro de la VM** con Docker. El script no crea la VM, no modifica el proxy del host ni el firewall, y no borra volúmenes ni datos.

### 1. Variables del servidor (sin `.env` en el proyecto)

Los secretos viven en el **entorno del servidor**, no en un `.env` versionado ni en el repositorio. La ruta recomendada es `/etc/openchurch/openchurch.env` (o la que indiques con `OPENCHURCH_ENV_FILE=/ruta/archivo`), con permisos restringidos:

```bash
sudo mkdir -p /etc/openchurch
sudo chmod 700 /etc/openchurch
sudo nano /etc/openchurch/openchurch.env
sudo chmod 600 /etc/openchurch/openchurch.env
```

El formato es `CLAVE="valor"` o `CLAVE=valor` (compatible con shell); parte de `.env.example`:

- **Obligatorias:** `POSTGRES_PASSWORD`, `RUSTFS_ACCESS_KEY_ID`, `RUSTFS_SECRET_ACCESS_KEY`. El compose falla con un mensaje claro si faltan (ya no hay credenciales por defecto).
- **Brevo (API HTTP, opcional):** `BREVO_API_KEY` (API key de Brevo) y `SMTP_FROM` (remitente verificado); tienen prioridad sobre el fallback SMTP. Sin ellos y sin SMTP, la app no envía correo y muestra el enlace copiable. Como respaldo opcional puedes definir a mano las cinco `SMTP_*` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` y `SMTP_FROM`).
- **Opcionales:** `POSTGRES_USER` (`openchurch`), `POSTGRES_DB` (`openchurch`), `RUSTFS_ENDPOINT` (`http://rustfs:9000`), `RUSTFS_BUCKET` (`openchurch`), `RUSTFS_REGION` (`us-east-1`), `RUSTFS_S3_PORT` (`9000`), `RUSTFS_CONSOLE_PORT` (`9001`).

`DATABASE_URL` no se define: `docker-compose.yml` la deriva siempre de `POSTGRES_USER`, `POSTGRES_PASSWORD` y `POSTGRES_DB`, de modo que Prisma y PostgreSQL usan siempre la misma contraseña. Si el archivo existe con permisos más abiertos que `600`/`400`, el script aborta pidiendo `chmod 600`; si existen archivo y variables exportadas, prevalece el archivo.

### 2. Ejecutar el despliegue

Desde la raíz del proyecto en la VM:

```bash
./scripts/deploy.sh
```

El script valida que estás en la raíz (`docker-compose.yml` y `Dockerfile`), que `docker`, `docker compose` y el daemon funcionan, carga el archivo de entorno del servidor y **pide de forma oculta** (sin eco) solo lo que falte:

- Contraseña de PostgreSQL (`POSTGRES_PASSWORD`).
- Clave de acceso y clave secreta de RustFS (`RUSTFS_ACCESS_KEY_ID`, `RUSTFS_SECRET_ACCESS_KEY`).
- Brevo API: clave API (`BREVO_API_KEY`) oculta y remitente verificado (`SMTP_FROM`) visible; el script ya no pide `SMTP_HOST`, `SMTP_USER` ni `SMTP_PASS`.

Si la respuesta queda vacía o se cierra la entrada, aborta sin tocar los contenedores. Si ya había variables definidas y no vacías, no pregunta e informa `Usando <VARIABLE> del entorno del servidor.`. Tras preguntar, ofrece guardar únicamente lo introducido en `$ENV_FILE` (por defecto `/etc/openchurch/openchurch.env`, permisos `600`) para no repetirlas; si no se puede escribir, avisa y continúa con los valores solo en memoria. El script nunca escribe un `.env` en el proyecto y avisa si detecta uno, sin usarlo.

Después ejecuta `docker compose up -d --build`, muestra `docker compose ps` y las últimas 40 líneas del log de la app, y termina indicando `docker compose logs -f app`. Es idempotente: no ejecuta `down` ni borra volúmenes (`postgres_data`, `rustfs_data`, `rustfs_logs`); las migraciones y `prisma generate` corren solas al arrancar el contenedor.

### 3. Puertos, proxy y accesos

Los puertos del compose se mantienen **sin cambios**: `8000` (app, mapeado al `3000` interno), `9000` (S3 de RustFS) y `9001` (consola de RustFS) quedan publicados en la VM para que los consumas a través de la red NAT/proxy del host. El script no toca el proxy del host, el firewall ni la VM, y no bindea a `127.0.0.1`.

**Cookies de sesión y proxy TLS:** si accedes directamente por **HTTP** a `http://<IP-de-la-VM>:8000`, la sesión y el ámbito funcionan: las cookies se emiten sin `Secure`. Si publicas OpenChurch detrás de un **proxy con TLS**, haz que reenvíe el protocolo real para que las cookies salgan con `Secure`:

- **Nginx:** añade `proxy_set_header X-Forwarded-Proto $scheme;` (junto a `Host` y `X-Forwarded-For`).
- **Caddy:** lo envía automáticamente.
- **HAProxy:** configura la cabecera `X-Forwarded-Proto` con el esquema real.

Si tu proxy no puede enviar esa cabecera, fuerza el atributo con la variable opcional `OPENCHURCH_COOKIE_SECURE` (`true`/`1` o `false`/`0`) en el entorno del servidor: prevalece sobre las cabeceras y se aplica a la cookie de sesión y a la de ámbito.

### 4. Copias de seguridad manuales recomendadas

El script no automatiza backups (el destino y la retención son del servidor). Antes de actualizar puedes guardar una copia manual:

```bash
docker compose exec -T postgres pg_dump -U "${POSTGRES_USER:-openchurch}" -d "${POSTGRES_DB:-openchurch}" > copia.sql
```

Copia también los objetos de RustFS (volumen `rustfs_data` o el bucket `RUSTFS_BUCKET`) según tu estrategia del servidor.

---

## Inicio rápido

En la VM, desde la raíz del proyecto:

```bash
./scripts/deploy.sh
```

Abre **http://<IP-de-la-VM>:8000** (o la URL que publique tu proxy del host). El puerto 8000 del host se mapea al 3000 del contenedor.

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

## Configuración de correo (API de Brevo)

Las invitaciones siempre muestran un **enlace copiable**. Si además quieres que se envíen por correo, define estas variables en el archivo de entorno del servidor (`/etc/openchurch/openchurch.env` con `chmod 600` o `OPENCHURCH_ENV_FILE`) o expórtalas en el servidor; `./scripts/deploy.sh` las pide si faltan (`BREVO_API_KEY` de forma oculta y `SMTP_FROM` visible):

```env
BREVO_API_KEY="tu-api-key-de-brevo"
SMTP_FROM="remitente-verificado@example.org"
```

OpenChurch envía por la **API HTTP de Brevo** (`POST https://api.brevo.com/v3/smtp/email`, cabecera `api-key`): `BREVO_API_KEY` es la **API key** y `SMTP_FROM` es la dirección del remitente verificado. Si `BREVO_API_KEY` está definida y `SMTP_FROM` es un correo válido, la API HTTP tiene prioridad.

Como **fallback opcional**, si no hay API key de Brevo pero sí `SMTP_HOST` y `SMTP_FROM` junto al resto de variables `SMTP_*` (`SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`), se usa el SMTP actual con `nodemailer`; el script de despliegue ya no pide esas variables, pero puedes definirlas manualmente en el entorno. Si no hay ninguna configuración de correo, OpenChurch no intenta enviar: muestra el enlace para que lo compartas manualmente. Si el envío falla, la invitación queda pendiente y el enlace sigue disponible.

> **Importante antes de exponer el servicio:** no uses credenciales de ejemplo. Define `POSTGRES_PASSWORD` y las claves de RustFS propias en el entorno del servidor (el compose falla si faltan y `./scripts/deploy.sh` las pide de forma oculta). No guardes secretos en `.env` dentro del proyecto.

---

## Comandos útiles

Despliegue y operación (en la VM, con Docker):

```bash
./scripts/deploy.sh                    # Valida entorno, pide credenciales que falten y despliega
docker compose ps                      # Estado de los contenedores
docker compose logs app --tail=120     # Ver las últimas líneas de la aplicación
docker compose logs -f app             # Seguir los logs de la aplicación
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
scripts/deploy.sh   Despliegue en la VM: entorno del servidor y credenciales ocultas
```

---

## Estado del proyecto

- **21 historias funcionales entregadas** (`US-001` … `US-021`), correspondientes a `F-01` … `F-09`.
- **552 tests en verde**, con lint, typecheck y build correctos.
- **`F-LEGAL` pendiente** (privacidad, términos y consentimientos): se aborda al final y no bloquea lo ya funcional.

---

## Nota legal y operativa

Antes de publicar en producción:

- Configura **HTTPS** en tu VPS (por ejemplo, con un reverse proxy y certificados). Si el proxy termina TLS, reenvía `X-Forwarded-Proto` (Nginx: `proxy_set_header X-Forwarded-Proto $scheme;`; Caddy lo hace automáticamente) para que la cookie de sesión y la de ámbito salgan `Secure`; en acceso HTTP directo la sesión funciona con cookies sin `Secure` (ver «Puertos, proxy y accesos»).
- Revisa y completa lo relativo a **privacidad y términos** cuando se cierre `F-LEGAL`.
- La aplicación actual **no pide datos fiscales**: solo muestra el número de cuenta bancaria, que se trata como dato público por decisión de diseño.

OpenChurch se entrega tal como está descrito aquí: sin pasarelas de pago, sin cobro en línea y sin funcionalidades que no estén implementadas.
