# F-24 — Despliegue de producción en la VM con variables del servidor y credenciales pedidas de forma oculta

- **Estado:** **`US-060` implementada el 2026-12-26, pendiente de revisión.**
- **Numeración comprobada (2026-12-26):** última historia usada `US-059` (`docs/features/023-carrusel-sin-barra-oscura.md`), última tarea `T-247`, última decisión `D-115`, último documento de feature `023`, último supuesto `Q-030`. Esta historia usa `US-060`, `T-248`…`T-251`, el documento `024`, la decisión `D-116` y el supuesto `Q-031`.
- **Objetivo:** responder a la petición del usuario: «crear un script .sh para producción… los puertos déjalos así porque los ocupo para acceder en una red nat, lo voy a desplegar en una VM, deja los puertos públicos; en mi servidor tengo un proxy, esos puertos solo se podrán acceder en local desde el host; también quiero que las variables del entorno sean las del servidor para evitar filtraciones del .env, ahí deberás hacer un cambio; el script se ejecutará en la VM, el script no crea la VM», ampliada después: «el script debe pedir las contraseñas de la DB y el servicio de almacenamiento, también la API de email de Brevo» («bravo» = **Brevo**).
- **Alcance:** `scripts/deploy.sh` (nuevo), `docker-compose.yml` (interpolación obligatoria y `DATABASE_URL` derivada; **sin tocar puertos**), `.env.example` (documentación de variables del servidor), `README.md`, dos tests nuevos en `src/test/infrastructure/`, este documento y `memory.md`. **Sin cambios en `Dockerfile`, `scripts/start.sh`, `src/features/users/data/mailer.ts`, `prisma/**`, código de aplicación, dependencias, `package.json`/lock, proxy del host ni firewall.** `F-LEGAL` permanece último y no bloquea.

## Diagnóstico (solo lectura, 2026-12-26)

- `docker-compose.yml` declara tres servicios (`postgres`, `rustfs`, `app`) más `rustfs-init`, con puertos `8000:3000` (app), `${RUSTFS_S3_PORT:-9000}:9000` y `${RUSTFS_CONSOLE_PORT:-9001}:9001` (RustFS). El usuario los usa a través de NAT desde el host (donde tiene un proxy), así que **se conservan públicos tal cual**; no se bindean a `127.0.0.1` ni se quitan los de RustFS.
- Todas las variables usan `${VAR:-default}`: `POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-openchurch}`, `RUSTFS_ACCESS_KEY: ${RUSTFS_ACCESS_KEY_ID:-rustfsadmin}`, `RUSTFS_SECRET_KEY: ${RUSTFS_SECRET_ACCESS_KEY:-rustfsadmin}`, `DATABASE_URL: ${DATABASE_URL:-postgresql://openchurch:openchurch@postgres:5432/openchurch?schema=public}`. Si faltan en el servidor, se usan credenciales por defecto conocidas y se filtran al público.
- `DATABASE_URL` con default fijo `openchurch:openchurch` queda desalineada si el usuario define otro `POSTGRES_PASSWORD`: PostgreSQL usaría la nueva contraseña y Prisma la vieja.
- `scripts/start.sh` es el `CMD` del contenedor (`Dockerfile`: `CMD ["sh", "./scripts/start.sh"]`, `COPY --from=builder /app/scripts ./scripts`): aplica migraciones, `prisma generate` y `exec npm run start`. No es un script de despliegue de la VM y no debe modificarse.
- **Correo (`src/features/users/data/mailer.ts`):** la app envía por **SMTP con nodemailer** leyendo `SMTP_HOST`, `SMTP_PORT` (default `587`), `SMTP_USER`, `SMTP_PASS` y `SMTP_FROM`; sin `SMTP_HOST`/`SMTP_FROM` queda desactivado y las invitaciones muestran enlace copiable. Brevo encaja por **SMTP relay** (`smtp-relay.brevo.com`, puerto `587`, usuario = login de Brevo y `SMTP_PASS` = «SMTP key»); la API HTTP de Brevo exigiría cambiar el mailer y queda **fuera de esta historia** (nota para confirmar con el usuario). No hay que tocar `mailer.ts` ni añadir variables nuevas.
- Tests existentes que leen `docker-compose.yml`: `src/test/infrastructure/container-startup.test.ts` (solo comprueba `COPY`/`CMD` del `Dockerfile` y que `app` no define `command`/`entrypoint`) y `src/features/users/__tests__/docker-compose-smtp.test.ts` (comprueba las cinco líneas SMTP con sus defaults). **Ninguno depende de las contraseñas por defecto ni de los puertos**, así que ambos siguen pasando sin cambios; no se debilitan ni se tocan.
- No existe `.env` versionado (`.gitignore` ignora `.env`, `.env.local`, `.env.*.local`); `.env.example` documenta los valores por defecto actuales.
- **Comprobación técnica en este plan (Docker Compose 5.8.1 local, `docker compose -f /tmp/ctest/c.yml config`):** la interpolación `${VAR:?mensaje}` aborta con `required variable ... is missing a value: mensaje`, y la anidación `postgresql://${POSTGRES_USER:-openchurch}:${POSTGRES_PASSWORD:?…}@postgres:5432/${POSTGRES_DB:-openchurch}?schema=public` produce `postgresql://openchurch:s3cr3t@postgres:5432/openchurch?schema=public` cuando la variable existe. Requiere Docker Compose v2 (plugin `docker compose`). `docker compose` y `bash` existen en la VM (Debian/Ubuntu).

## Decisiones de diseño (`D-116`)

### 1. Script de despliegue `scripts/deploy.sh` (nuevo, se ejecuta **dentro de la VM**)

- Responsabilidad única: validar el entorno, pedir de forma oculta las credenciales que falten y desplegar/re-desplegar con `docker compose` desde la raíz del proyecto. **No crea la VM, no toca el proxy del host, no toca firewall (`ufw`/`iptables`), no escribe `.env` en el proyecto, no ejecuta `docker compose down` ni borra volúmenes.**
- Shebang **`#!/usr/bin/env bash`** con `set -eu` y `chmod +x`: se elige bash porque `read -r -s` (entrada sin eco) es nativo y fiable en TTY; en POSIX puro habría que manipular `stty -echo`/restaurar con `trap`, más frágil si el usuario interrumpe. Sin `set -x` (no imprimir valores). Sin `docker compose config` (imprimiría `DATABASE_URL` con la contraseña).
- Flujo y validaciones previas (cada fallo aborta con mensaje claro en `stderr` y código ≠ 0):
  1. **Raíz del proyecto:** deben existir `docker-compose.yml` y `Dockerfile` en el directorio actual; si no, aborta («Ejecuta este script desde la raíz del proyecto…»). No hace `cd` por su cuenta.
  2. **Docker disponible:** `command -v docker >/dev/null 2>&1`.
  3. **Docker Compose disponible:** `docker compose version >/dev/null 2>&1`.
  4. **Daemon accesible:** `docker info >/dev/null 2>&1`.
  5. **Carga del entorno del servidor (punto 2).**
  6. **Credenciales interactivas ocultas (punto 3).**
  7. **Aviso** (no fatal) si existe `./.env` en la raíz del proyecto: se indica que este script no lo usa y que los secretos viven en el archivo del servidor; no se lee ni se borra.
- Despliegue: `docker compose up -d --build` (idempotente: reconstruye la imagen de `app` y recrea solo lo necesario; conserva volúmenes `postgres_data`, `rustfs_data`, `rustfs_logs`; no resetea datos). **Se decide no pasar `--pull always`**: con `rustfs/rustfs:latest` y `alpine:3.24` podría actualizar imágenes sin control en cada despliegue; las actualizaciones de imágenes base se harán explícitamente cuando el usuario lo pida.
- Después de `up`: `docker compose ps` y `docker compose logs app --tail=40`, y un mensaje final con cómo seguir logs (`docker compose logs -f app`). Con `set -e`, si `up` falla el script sale ≠ 0 sin continuar.
- **Copias de seguridad:** no se automatizan en este script (el destino, retención y credenciales del backup son del servidor y no deben inventarse). Se documenta en `README.md` el comando manual recomendado (`docker compose exec -T postgres pg_dump -U "${POSTGRES_USER:-openchurch}" -d "${POSTGRES_DB:-openchurch}" > copia.sql` y copia del volumen/bucket de RustFS) y se registra en `Q-031`.

### 2. Variables de entorno del servidor, sin `.env` en el proyecto

- **Archivo de entorno fuera del repo + variables exportadas + prompts para lo que falte:**
  - Ruta por defecto `/etc/openchurch/openchurch.env`, sobreescribible con `OPENCHURCH_ENV_FILE=/ruta/archivo`.
  - Si el archivo existe: se valida que sea regular y legible; se comprueba que sus permisos no den acceso a grupo ni a otros (modo terminado en `00`, p. ej. `600`/`400`; si no, aborta y **exige `chmod 600`**); se carga con `set -a; . "$env_file"; set +a` **sin imprimir valores**. Formato: líneas `CLAVE="valor"` o `CLAVE=valor` compatibles con shell (como `.env.example`).
  - Si el archivo no existe (aunque `OPENCHURCH_ENV_FILE` esté definido apuntando a una ruta futura): no se aborta; se usarán las variables ya exportadas y se pedirán las que falten (punto 3). La ruta indicada será el destino si el usuario acepta guardar.
  - Si existen archivo y variables exportadas, **gana el archivo** (al hacer `.` sobreescribe lo exportado); se documenta para evitar sorpresas. Nunca se crea ni se escribe un `.env` en el proyecto; `docker compose` ya no necesita `.env` porque las variables llegan exportadas por el script.
- **Variables obligatorias para el compose (sin default; `docker compose` falla con `:?`):** `POSTGRES_PASSWORD`, `RUSTFS_ACCESS_KEY_ID`, `RUSTFS_SECRET_ACCESS_KEY`. Se eligen también las claves de RustFS porque el par por defecto `rustfsadmin`/`rustfsadmin` es público y conocido; así no queda ninguna credencial por defecto en el compose.
- **Variables opcionales (conservan default):** `POSTGRES_USER` (`openchurch`), `POSTGRES_DB` (`openchurch`), `RUSTFS_ENDPOINT` (`http://rustfs:9000`), `RUSTFS_BUCKET` (`openchurch`), `RUSTFS_REGION` (`us-east-1`), `RUSTFS_S3_PORT` (`9000`), `RUSTFS_CONSOLE_PORT` (`9001`), `SMTP_PORT` (`587`). SMTP sigue siendo opcional en la app (sin `SMTP_HOST`/`SMTP_FROM` queda el enlace copiable), pero el script pide la configuración de Brevo cuando falta (punto 3).
- **`DATABASE_URL` derivada en el compose (no se acepta override):**
  ```yaml
  DATABASE_URL: postgresql://${POSTGRES_USER:-openchurch}:${POSTGRES_PASSWORD:?Falta POSTGRES_PASSWORD en el entorno del servidor}@postgres:5432/${POSTGRES_DB:-openchurch}?schema=public
  ```
  Así la contraseña de Prisma y la de PostgreSQL son siempre la misma por construcción; se elimina el default `openchurch:openchurch` y la posibilidad de desalineación. `POSTGRES_USER` y `POSTGRES_DB` no se preguntan: usan los defaults `openchurch`/`openchurch` salvo que el usuario los exporte o los ponga en el archivo de entorno. Un `DATABASE_URL` exportado en la shell se ignora (documentado en README y `.env.example`). La BD externa a este compose queda fuera de alcance.
- Mensajes `:?` del compose en español y sin valores: `Falta POSTGRES_PASSWORD en el entorno del servidor`, `Falta RUSTFS_ACCESS_KEY_ID en el entorno del servidor`, `Falta RUSTFS_SECRET_ACCESS_KEY en el entorno del servidor`. El compose los usa en `postgres`/`rustfs`/`app`; el script ya valida antes, y `docker compose` a mano también queda protegido.

### 3. Prompts ocultos de credenciales y Brevo (SMTP relay)

- **Regla común (`ask_required <NOMBRE> <etiqueta> <hidden|plain>`):**
  - Si la variable **ya está definida y no vacía** en el entorno (archivo cargado o exportada), **no se pregunta**: imprime `[OpenChurch] Usando <NOMBRE> del entorno del servidor.` (sin valor) y continúa.
  - Si falta o está vacía: imprime el prompt en `stderr` (`[OpenChurch] <etiqueta> (<NOMBRE>): `), lee de `stdin` **sin eco** con `IFS= read -r -s value` para credenciales (y `IFS= read -r value` solo para datos no secretos como remitente/usuario), imprime un salto de línea en `stderr`, y:
    - si la lectura falla (EOF/entrada cerrada) → aborta con mensaje claro;
    - si el valor queda **vacío** → aborta con `<NOMBRE> no puede estar vacío.` (no se acepta vacío para las credenciales pedidas);
    - si es válido, `export "$NOMBRE=$value"` y `unset value`; se añade el nombre a `PROMPTED_VARS` (solo nombres, nunca valores).
  - Se usa expansión indirecta de bash (`${!name:-}`) para leer sin `eval`. Los valores **nunca** se imprimen, no se pasan como argumentos de proceso (solo entorno exportado al hijo `docker compose`) ni se escriben en logs; el prompt no usa `set -x`.
- **Qué se pregunta (en este orden) y cómo se mapea:**
  1. `POSTGRES_PASSWORD` — «Contraseña de PostgreSQL» — **oculto**. `POSTGRES_USER` y `POSTGRES_DB` **no se preguntan**: defaults `openchurch`/`openchurch` del compose (cambiables por entorno/archivo).
  2. `RUSTFS_ACCESS_KEY_ID` — «Clave de acceso de RustFS» — **oculto**.
  3. `RUSTFS_SECRET_ACCESS_KEY` — «Clave secreta de RustFS» — **oculto**. Se pregunta también el access key (no solo el secreto) para no dejar el par `rustfsadmin` por defecto y mantener coherencia entre el servicio `rustfs` y `app`.
  4. `SMTP_HOST` — **no se pregunta**: si falta, se exporta `smtp-relay.brevo.com` (relay SMTP de Brevo) con aviso `[OpenChurch] Usando SMTP_HOST=smtp-relay.brevo.com (relay SMTP de Brevo).`. Si el usuario define otro host en el archivo/entorno, se respeta. `SMTP_PORT` usa el default `587` del compose.
  5. `SMTP_USER` — «Usuario SMTP de Brevo (correo de la cuenta)» — **visible** (no es secreto; dato de Brevo).
  6. `SMTP_PASS` — «Clave SMTP de Brevo (SMTP key)» — **oculto**; se mapea a `SMTP_PASS`, que es lo que lee `mailer.ts`.
  7. `SMTP_FROM` — «Remitente verificado (SMTP_FROM)» — **visible**.
  - **Brevo:** se asume el **relay SMTP** de Brevo (`smtp-relay.brevo.com:587`, usuario de la cuenta y SMTP key como contraseña), compatible con las cinco variables `SMTP_*` actuales y con `nodemailer` sin tocar código. La **API HTTP** de Brevo (otra URL/clave y cambio en `mailer.ts` para enviar por HTTP) queda **fuera de alcance**; se deja nota en `Q-031` por si el usuario prefiere esa vía en una historia futura. `mailer.ts` no se modifica.
- **Persistencia de lo introducido (`Q-031`):** tras recoger las credenciales, si se preguntó al menos una variable, el script ofrece guardarlas en el archivo del servidor **fuera del repo** (`$ENV_FILE`, por defecto `/etc/openchurch/openchurch.env`):
  - Prompt visible: `¿Guardar las credenciales introducidas en <ENV_FILE> (chmod 600) para no pedirlas de nuevo? [S/n] ` por `stdout`/`stderr` (sí por defecto; si no hay entrada/EOF se interpreta como **no**).
  - Si acepta: `umask 077`, crea el directorio padre si falta (`mkdir -p`), crea el archivo si no existe (cabecera `# Entorno de OpenChurch (generado por scripts/deploy.sh)`), hace `chmod 600` y **añade al final** solo las variables introducidas con `printf '%s=%q\n' "$nombre" "${!nombre}" >> "$ENV_FILE"` (builtin; `%q` produce un valor seguro de volver a cargar con `.`; no se pasan valores a comandos externos ni se imprimen). No se reescribe ni se duplica lo ya existente en un archivo previo.
  - Si falla la escritura (p. ej. sin permisos sobre `/etc`): aviso claro y **se continúa el despliegue** con las variables solo en memoria de esa ejecución (nunca se aborta el despliegue por no poder guardar).
  - Si rechaza: aviso `Las variables introducidas se usarán solo en esta ejecución (no se guardaron).` y se despliega igualmente.
  - Nunca se guarda nada en `.env` del proyecto ni en el repositorio; en una segunda ejecución con el archivo guardado no se vuelve a preguntar.

### 4. `docker-compose.yml` resultante (puertos intactos)

- **Sin cambios:** `ports` de `rustfs` (`"${RUSTFS_S3_PORT:-9000}:9000"`, `"${RUSTFS_CONSOLE_PORT:-9001}:9001"`) y de `app` (`"8000:3000"`), `postgres` sin puertos publicados, `rustfs-init`, healthchecks, `volumes`, `restart`, `depends_on`, línea de puertos sin `127.0.0.1`.
- **Cambios exactos:**
  ```yaml
  # postgres.environment
  POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Falta POSTGRES_PASSWORD en el entorno del servidor}
  # rustfs.environment
  RUSTFS_ACCESS_KEY: ${RUSTFS_ACCESS_KEY_ID:?Falta RUSTFS_ACCESS_KEY_ID en el entorno del servidor}
  RUSTFS_SECRET_KEY: ${RUSTFS_SECRET_ACCESS_KEY:?Falta RUSTFS_SECRET_ACCESS_KEY en el entorno del servidor}
  # app.environment
  DATABASE_URL: postgresql://${POSTGRES_USER:-openchurch}:${POSTGRES_PASSWORD:?Falta POSTGRES_PASSWORD en el entorno del servidor}@postgres:5432/${POSTGRES_DB:-openchurch}?schema=public
  RUSTFS_ACCESS_KEY_ID: ${RUSTFS_ACCESS_KEY_ID:?Falta RUSTFS_ACCESS_KEY_ID en el entorno del servidor}
  RUSTFS_SECRET_ACCESS_KEY: ${RUSTFS_SECRET_ACCESS_KEY:?Falta RUSTFS_SECRET_ACCESS_KEY en el entorno del servidor}
  ```
  El resto de líneas (`POSTGRES_USER`, `POSTGRES_DB`, `RUSTFS_ENDPOINT`, `RUSTFS_BUCKET`, `RUSTFS_REGION`, las cinco `SMTP_*`) quedan literalmente igual.
- **`Dockerfile`:** sin cambios. Su `ENV DATABASE_URL="postgresql://openchurch:openchurch@…"` es solo de build (no conecta a la BD) y en runtime lo sobreescribe el `environment` del compose; no es una credencial de producción.
- **`.env.example`:** pasa a documentar las variables del servidor (obligatorias, Brevo SMTP y opcionales), el formato `CLAVE="valor"`, la ruta recomendada `/etc/openchurch/openchurch.env` con `chmod 600`, que el script pide lo que falte de forma oculta y que `DATABASE_URL` la construye el compose a partir de `POSTGRES_*`. Se quita la instrucción de copiarlo a `.env` y la línea `DATABASE_URL`.

### 5. Script propuesto (referencia para el implementador)

```bash
#!/usr/bin/env bash
set -eu

# Despliegue de OpenChurch dentro de la VM: valida entorno, pide credenciales ocultas
# que falten y re-despliega con docker compose. No crea la VM, no toca el proxy del
# host ni el firewall y no borra volúmenes ni datos.
ENV_FILE="${OPENCHURCH_ENV_FILE:-/etc/openchurch/openchurch.env}"
PROMPTED_VARS=()

fail() {
  printf '[OpenChurch] ERROR: %s\n' "$1" >&2
  exit 1
}

if [ ! -f docker-compose.yml ] || [ ! -f Dockerfile ]; then
  fail "Ejecuta este script desde la raíz del proyecto (deben existir docker-compose.yml y Dockerfile)."
fi

command -v docker >/dev/null 2>&1 || fail "Docker no está instalado o no está en el PATH."
docker compose version >/dev/null 2>&1 || fail "Docker Compose ('docker compose') no está disponible."
docker info >/dev/null 2>&1 || fail "El daemon de Docker no está accesible (¿está arrancado y tienes permisos?)."

if [ -e "$ENV_FILE" ]; then
  [ -f "$ENV_FILE" ] || fail "La ruta $ENV_FILE no es un archivo regular."
  [ -r "$ENV_FILE" ] || fail "El archivo de entorno $ENV_FILE no se puede leer."
  mode=$(stat -c '%a' "$ENV_FILE")
  case "$mode" in
    *00) ;;
    *) fail "El archivo de entorno $ENV_FILE tiene permisos demasiado abiertos ($mode). Ejecuta: chmod 600 $ENV_FILE" ;;
  esac
  set -a
  . "$ENV_FILE"
  set +a
fi

ask_required() {
  local name="$1" label="$2" visibility="$3" value=""
  if [ -n "${!name:-}" ]; then
    printf '[OpenChurch] Usando %s del entorno del servidor.\n' "$name"
    return 0
  fi
  printf '[OpenChurch] %s (%s): ' "$label" "$name" >&2
  if [ "$visibility" = "hidden" ]; then
    if ! IFS= read -r -s value; then
      printf '\n' >&2
      fail "No se pudo leer $name (entrada cerrada)."
    fi
  else
    if ! IFS= read -r value; then
      printf '\n' >&2
      fail "No se pudo leer $name (entrada cerrada)."
    fi
  fi
  printf '\n' >&2
  if [ -z "$value" ]; then
    fail "$name no puede estar vacío."
  fi
  export "$name=$value"
  unset value
  PROMPTED_VARS+=("$name")
}

ask_required POSTGRES_PASSWORD "Contraseña de PostgreSQL" hidden
ask_required RUSTFS_ACCESS_KEY_ID "Clave de acceso de RustFS" hidden
ask_required RUSTFS_SECRET_ACCESS_KEY "Clave secreta de RustFS" hidden

if [ -z "${SMTP_HOST:-}" ]; then
  export SMTP_HOST="smtp-relay.brevo.com"
  PROMPTED_VARS+=("SMTP_HOST")
  printf '[OpenChurch] Usando SMTP_HOST=smtp-relay.brevo.com (relay SMTP de Brevo).\n'
fi
ask_required SMTP_USER "Usuario SMTP de Brevo (correo de la cuenta)" plain
ask_required SMTP_PASS "Clave SMTP de Brevo (SMTP key)" hidden
ask_required SMTP_FROM "Remitente verificado (SMTP_FROM)" plain

if [ "${#PROMPTED_VARS[@]}" -gt 0 ]; then
  answer=""
  printf '[OpenChurch] ¿Guardar las credenciales introducidas en %s (chmod 600) para no pedirlas de nuevo? [S/n] ' "$ENV_FILE" >&2
  if IFS= read -r answer; then :; else answer="n"; fi
  case "${answer:-s}" in
    s|S|si|sí|Si|Sí|y|Y|"")
      env_dir="$(dirname "$ENV_FILE")"
      if mkdir -p -- "$env_dir" && { [ -f "$ENV_FILE" ] || printf '# Entorno de OpenChurch (generado por scripts/deploy.sh)\n' >> "$ENV_FILE"; } \
         && chmod 600 "$ENV_FILE"; then
        umask 077
        saved=1
        for name in "${PROMPTED_VARS[@]}"; do
          printf '%s=%q\n' "$name" "${!name}" >> "$ENV_FILE" || saved=0
        done
        if [ "$saved" -eq 1 ]; then
          printf '[OpenChurch] Credenciales guardadas en %s (chmod 600).\n' "$ENV_FILE"
        else
          printf '[OpenChurch] Aviso: no se pudieron guardar todas las credenciales en %s; se usarán solo en esta ejecución.\n' "$ENV_FILE" >&2
        fi
      else
        printf '[OpenChurch] Aviso: no se pudo escribir %s; las credenciales se usarán solo en esta ejecución.\n' "$ENV_FILE" >&2
      fi
      ;;
    *)
      printf '[OpenChurch] Las variables introducidas se usarán solo en esta ejecución (no se guardaron).\n'
      ;;
  esac
fi

if [ -e .env ]; then
  echo "[OpenChurch] Aviso: existe .env en la raíz del proyecto; este script no lo usa (los secretos viven en $ENV_FILE o en el entorno del servidor)." >&2
fi

echo "[OpenChurch] Reconstruyendo la imagen y levantando los contenedores…"
docker compose up -d --build

echo "[OpenChurch] Estado de los contenedores:"
docker compose ps

echo "[OpenChurch] Últimas líneas del log de la aplicación:"
docker compose logs app --tail=40

echo "[OpenChurch] Despliegue completado. Para seguir los logs: docker compose logs -f app"
```

Notas de implementación: `umask 077` debe fijarse **antes** de crear el archivo (en el borrador, moverlo al inicio del bloque de guardado); no se usa `set -x`, no se imprimen valores y los mensajes de error nunca los incluyen. Los `printf` de guardado son builtins de bash (no exponen el valor en `ps`); `docker compose` solo recibe los valores por entorno exportado.

### 6. Tests previstos (reales, sin Docker ni daemon)

- **`src/test/infrastructure/deploy-script.test.ts`** (patrón de `container-startup.test.ts`, `spawnSync` con `/bin/bash` y stubs temporales de `docker` en `PATH` que registran `docker $*` en un log y simulan códigos de salida por variables de escenario; `input` con `\n` para los prompts; limpieza con `mkdtemp` en `afterEach`):
  - **Estático:** empieza por `#!/usr/bin/env bash`, contiene `set -eu`, pasa `bash -n scripts/deploy.sh`, bit de ejecución (`fs.statSync(...).mode & 0o111`), contiene `docker compose up -d --build`, `docker compose ps`, `docker compose logs app --tail=40`, `OPENCHURCH_ENV_FILE` y `/etc/openchurch/openchurch.env`, `set -a`/`set +a`, `read -r -s` (prompt oculto), `smtp-relay.brevo.com`, `chmod 600`, `POSTGRES_PASSWORD`, `RUSTFS_ACCESS_KEY_ID`, `RUSTFS_SECRET_ACCESS_KEY`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`; no contiene `set -x`, `docker compose down`, `down -v`, `volume rm`, `docker compose config`, `systemctl`, `ufw`, `iptables`, `nginx`, `caddy`, `curl`, `wget`, `git`, `qemu`, `virt-install`, `multipass`, `ssh`, `scp`, ni `echo`/`printf` que interpolen `$POSTGRES_PASSWORD`, `$RUSTFS_SECRET_ACCESS_KEY`, `$SMTP_PASS` hacia stdout; no escribe `.env` (sin `> .env`/`>> .env`).
  - **Ejecución con stubs** (cwd `REPO_ROOT` en los casos de éxito; `OPENCHURCH_ENV_FILE` apunta a un archivo temporal en los casos con archivo; variables de entorno del proceso hijo limpias de `POSTGRES_PASSWORD`/RustFS/SMTP):
    1. **Archivo `600` completo** (incluidas `SMTP_*`): exit 0 sin preguntas (stdin cerrado), llamadas exactas `docker compose version`, `docker info`, `docker compose up -d --build`, `docker compose ps`, `docker compose logs app --tail=40`; stdout/stderr sin valores secretos.
    2. **Todo exportado en el entorno** (sin archivo): exit 0, mensajes «Usando POSTGRES_PASSWORD/RUSTFS_…/SMTP_… del entorno del servidor», sin prompts, mismas llamadas.
    3. **Faltan credenciales y se teclean**: archivo solo con `POSTGRES_USER`/`POSTGRES_DB` o vacío; `input` con `POSTGRES_PASSWORD`, claves RustFS, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` y `n` a guardar; exit 0, aparecen las etiquetas de prompt y `Usando SMTP_HOST=smtp-relay.brevo.com`, llamadas correctas, y **ningún valor secreto aparece en stdout/stderr**.
    4. **Falta solo Brevo**: archivo con DB/RustFS; `SMTP_HOST` se fija a `smtp-relay.brevo.com` y se piden `SMTP_USER`/`SMTP_PASS`/`SMTP_FROM`; exit 0.
    5. **Respuesta vacía** en un prompt (p. ej. `POSTGRES_PASSWORD` vacío) → exit ≠ 0, mensaje «POSTGRES_PASSWORD no puede estar vacío.», **sin `up`**.
    6. **Entrada cerrada (EOF)** en el primer prompt → exit ≠ 0, mensaje de entrada cerrada, sin `up`.
    7. **Guardar en archivo (`s`)**: `OPENCHURCH_ENV_FILE=<tmp>/openchurch.env`, se teclean credenciales, respuesta `s`; el archivo existe con modo `600`, contiene las claves (sin `.env` en el repo); una segunda ejecución contra el mismo archivo (stdin cerrado) termina 0 **sin preguntar** y con las mismas llamadas.
    8. **No guardar (`n`)**: el archivo no se crea y el despliegue continúa en memoria.
    9. **Archivo existente con permisos abiertos** (`chmod 644`) → exit ≠ 0, mensaje con `chmod 600`, sin prompts ni `up`.
    10. **Docker ausente** (PATH = directorio vacío temporal) → exit ≠ 0, mensaje «Docker no está instalado…», sin llamadas.
    11. **`docker compose version` falla / `docker info` falla** (stub por escenario) → exit ≠ 0, sin `up`.
    12. **Fuera de la raíz** (cwd temporal sin `docker-compose.yml`) → exit ≠ 0, mensaje de raíz, sin llamadas.
    - Honestidad: no hace falta TTY real para los tests; el ocultamiento se verifica por contrato estático (`read -r -s`) y porque los valores tecleados por stdin nunca aparecen en la salida. No se testea timing de eco en TTY.
- **`src/test/infrastructure/docker-compose-production.test.ts`** (contrato estático del compose):
  - Puertos intactos: `app` contiene `- "8000:3000"` exactamente una vez; `rustfs` contiene `${RUSTFS_S3_PORT:-9000}:9000` y `${RUSTFS_CONSOLE_PORT:-9001}:9001`; ninguna línea `ports` contiene `127.0.0.1`; `postgres` no publica puertos.
  - Variables obligatorias con `:?`: `POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?…}` en `postgres`; `RUSTFS_ACCESS_KEY: ${RUSTFS_ACCESS_KEY_ID:?…}` y `RUSTFS_SECRET_KEY: ${RUSTFS_SECRET_ACCESS_KEY:?…}` en `rustfs`; en `app` `RUSTFS_ACCESS_KEY_ID`/`RUSTFS_SECRET_ACCESS_KEY` también con `:?` y `DATABASE_URL` construida con `${POSTGRES_USER:-openchurch}`, `${POSTGRES_PASSWORD:?…}` y `${POSTGRES_DB:-openchurch}`.
  - Sin credenciales por defecto: el compose no contiene `rustfsadmin`, no contiene `POSTGRES_PASSWORD:-openchurch` ni `DATABASE_URL:-` ni `openchurch:openchurch@`.
  - Opcionales intactas: `POSTGRES_USER:-openchurch`, `POSTGRES_DB:-openchurch`, `RUSTFS_ENDPOINT:-http://rustfs:9000`, `RUSTFS_BUCKET:-openchurch`, `RUSTFS_REGION:-us-east-1`, y las cinco líneas SMTP exactas de hoy.
  - Volúmenes `postgres_data`, `rustfs_data`, `rustfs_logs` presentes; `app`/`postgres`/`rustfs` con `restart: unless-stopped`.
- **Tests existentes:** `container-startup.test.ts` y `docker-compose-smtp.test.ts` deben seguir en verde **sin modificarlos** (si algún contrato se rompiera, detenerse y reportar; no debilitar aserciones).

---

## `US-060` — Desplegar OpenChurch en la VM con un script que pide credenciales ocultas y protege el entorno

> **Como** administrador del servidor que ejecuta OpenChurch en una VM con Docker, **quiero** un script de despliegue que use las variables del servidor sin `.env` en el proyecto, pida de forma oculta las credenciales que falten (PostgreSQL, RustFS y Brevo) y re-despliegue con `docker compose` conservando los puertos públicos, **para** desplegar y actualizar de forma segura e idempotente sin filtrar secretos ni depender de credenciales por defecto.

- **Estado:** `[x]` Implementada el 2026-12-26, pendiente de revisión (`scripts/deploy.sh`, `docker-compose.yml`, `.env.example`, tests nuevos y documentación).
- **Usabilidad al terminar:**
  - En la VM, el usuario ejecuta `./scripts/deploy.sh` desde la raíz del proyecto. Si ya definió sus variables en `/etc/openchurch/openchurch.env` (`chmod 600`) o en el entorno, no se le pregunta nada; si falta alguna credencial, el script la pide de forma oculta (sin eco): contraseña de PostgreSQL, claves de RustFS y SMTP de Brevo (`SMTP_USER`, `SMTP_PASS`/SMTP key y `SMTP_FROM`, con `SMTP_HOST=smtp-relay.brevo.com` por defecto). Al terminar ofrece guardarlas en el archivo del servidor fuera del repo (`chmod 600`) para no repetirlas.
  - Después valida y ejecuta `docker compose up -d --build`, muestra `docker compose ps` y las últimas líneas del log de `app`.
  - Si falta Docker, Docker Compose, el daemon, o una credencial queda vacía o la entrada se cierra —o el archivo tiene permisos abiertos— el script se detiene antes de tocar contenedores con un mensaje claro en español; `docker compose` también falla por sí solo si se usa a mano sin variables sensibles.
  - `POSTGRES_PASSWORD` y las claves de RustFS ya no tienen valores por defecto en el compose; `DATABASE_URL` se deriva de `POSTGRES_*` y nunca queda desalineada. El correo usa el relay SMTP de Brevo sin cambios en `mailer.ts`.
  - Los puertos siguen siendo `8000` (app), `9000` y `9001` (RustFS), públicos dentro de la VM para el NAT/proxy del host; el script no toca el proxy ni el firewall ni crea la VM.
  - Volver a ejecutar `./scripts/deploy.sh` es seguro: reconstruye/actualiza sin borrar volúmenes ni datos y sin pedir de nuevo credenciales si se guardaron.

### Criterios de aceptación

1. **Script de despliegue en la VM**
   - **Dado** `scripts/deploy.sh`, **cuando** se inspecciona, **entonces** existe con bit de ejecución, empieza por `#!/usr/bin/env bash`, usa `set -eu`, pasa `bash -n`, y no contiene `set -x`, `docker compose down`, `down -v`, `volume rm`, `docker compose config`, `systemctl`, `ufw`, `iptables`, `nginx`, `caddy`, ni instrucciones para crear una VM (`qemu`, `virt-install`, `multipass`, `ssh`, `scp`).
   - **Dado** la raíz del proyecto con Docker, Compose y daemon disponibles y todas las credenciales definidas (archivo o entorno), **cuando** se ejecuta `scripts/deploy.sh`, **entonces** termina con código 0 sin preguntar, llama en este orden a `docker compose version`, `docker info`, `docker compose up -d --build`, `docker compose ps` y `docker compose logs app --tail=40`; imprime cómo seguir logs (`docker compose logs -f app`) y **no imprime ningún valor secreto** en stdout ni stderr.
   - **Dado** que se ejecuta dos veces seguidas, **cuando** ambas terminan, **entonces** las dos usan `up -d --build` (idempotente) y nunca ejecutan `down`, `rm` de volúmenes ni borran datos.
   - **Dado** un directorio que no es la raíz del proyecto, **cuando** se ejecuta, **entonces** sale ≠ 0 con un mensaje que pide ejecutarlo desde la raíz (donde están `docker-compose.yml` y `Dockerfile`) y no invoca Docker.
   - **Dado** un entorno sin `docker`, sin el plugin `docker compose` o con el daemon caído, **cuando** se ejecuta, **entonces** sale ≠ 0 con un mensaje claro que identifica qué falta y no llama a `docker compose up`.
   - **Dado** que existe `./.env` en el proyecto, **cuando** se ejecuta, **entonces** avisa de que no se usa (sin leerlo, borrarlo ni modificarlo) y continúa con el entorno del servidor.

2. **Variables del servidor, prompts ocultos y sin `.env` en el proyecto**
   - **Dado** `OPENCHURCH_ENV_FILE` sin definir y `/etc/openchurch/openchurch.env` existente con modo `600`/`400` y las variables necesarias, **cuando** se ejecuta el script, **entonces** las carga con `set -a; . "$ENV_FILE"; set +a`, no pregunta nada y las exporta a `docker compose` sin mostrar sus valores.
   - **Dado** el mismo archivo con permisos de grupo u otros (p. ej. `644`/`640`), **cuando** se ejecuta, **entonces** aborta antes de preguntar y de llamar a `up`, con un mensaje que pide `chmod 600`.
   - **Dado** que falta `POSTGRES_PASSWORD`, `RUSTFS_ACCESS_KEY_ID`, `RUSTFS_SECRET_ACCESS_KEY`, `SMTP_USER`, `SMTP_PASS` o `SMTP_FROM`, **cuando** se ejecuta el script en un terminal, **entonces** pregunta por cada una que falte mostrando etiqueta en español y nombre de la variable, **sin eco** (`read -r -s` para las credenciales), **sin imprimir nunca el valor** después, y si la variable ya estaba definida y no vacía no la pregunta e informa «Usando \<NOMBRE\> del entorno del servidor.».
   - **Dado** que `SMTP_HOST` no está definido, **cuando** se ejecuta el script, **entonces** lo exporta como `smtp-relay.brevo.com` (relay SMTP de Brevo) y lo informa; si el usuario lo definió con otro valor, lo respeta; `SMTP_PORT` conserva el default `587` del compose.
   - **Dado** que la respuesta a una credencial pedida queda vacía, **cuando** se pulsa Enter, **entonces** el script sale ≠ 0 con «\<NOMBRE\> no puede estar vacío.» y no llama a `docker compose up`. **Dado** que la entrada está cerrada (EOF), **entonces** sale ≠ 0 con mensaje claro y sin `up`.
   - **Dado** que el usuario introduce credenciales por prompt, **cuando** termina el script, **entonces** los valores no aparecen en stdout/stderr, no se pasan como argumentos de proceso (`ps`) ni se escriben en el repo; solo llegan a `docker compose` como variables exportadas.
   - **Dado** que se pidió al menos una variable, **cuando** el script pregunta si guardarlas, **entonces**: si responde que sí (`s`/vacío), crea o añade al archivo `$ENV_FILE` (por defecto `/etc/openchurch/openchurch.env`, fuera del repo) solo las variables introducidas, con permisos `600` y formato recargable por el shell; una segunda ejecución con ese archivo no pregunta y despliega; si responde que no (`n`) o no hay entrada, no crea ni modifica el archivo y despliega usando las variables solo en memoria. Si no puede escribir el archivo, avisa y continúa el despliegue.
   - **Dado** el script, **cuando** se revisa, **entonces** no crea ni escribe ningún `.env` en el proyecto, no usa `set -x` y no pone valores de variables en `echo`/`printf`/mensajes.

3. **Compose sin credenciales por defecto y con `DATABASE_URL` coherente**
   - **Dado** `docker-compose.yml`, **cuando** se inspecciona, **entonces** `POSTGRES_PASSWORD` en `postgres`, `RUSTFS_ACCESS_KEY_ID` y `RUSTFS_SECRET_ACCESS_KEY` en `rustfs` y `app`, y `POSTGRES_PASSWORD` dentro de `DATABASE_URL` usan `${VAR:?mensaje}` con mensaje en español; el archivo no contiene `rustfsadmin`, `POSTGRES_PASSWORD:-openchurch`, `DATABASE_URL:-` ni `openchurch:openchurch@`.
   - **Dado** las variables `POSTGRES_USER`/`POSTGRES_DB` opcionales, **cuando** se revisa el compose, **entonces** `DATABASE_URL` es `postgresql://${POSTGRES_USER:-openchurch}:${POSTGRES_PASSWORD:?…}@postgres:5432/${POSTGRES_DB:-openchurch}?schema=public`, por lo que la contraseña de Prisma coincide siempre con la de PostgreSQL; el script no pregunta `POSTGRES_USER`/`POSTGRES_DB` y usa los defaults salvo que estén definidos.
   - **Dado** el compose con las variables obligatorias ausentes, **cuando** se ejecuta `docker compose config`, **entonces** falla mostrando el mensaje `Falta POSTGRES_PASSWORD en el entorno del servidor` (o el de la variable RustFS ausente) sin usar credenciales por defecto; con las variables definidas, `docker compose config` muestra `DATABASE_URL` derivada sin errores.
   - **Dado** el compose, **cuando** se revisa, **entonces** las variables opcionales conservan sus defaults (`POSTGRES_USER`, `POSTGRES_DB`, `RUSTFS_ENDPOINT`, `RUSTFS_BUCKET`, `RUSTFS_REGION`, puertos de RustFS y las cinco `SMTP_*` exactamente como hoy) y `Dockerfile`, `scripts/start.sh` y `src/features/users/data/mailer.ts` no cambian.

4. **Puertos públicos intactos**
   - **Dado** `docker-compose.yml`, **cuando** se revisa, **entonces** `app` publica `"8000:3000"`, `rustfs` publica `"${RUSTFS_S3_PORT:-9000}:9000"` y `"${RUSTFS_CONSOLE_PORT:-9001}:9001"`, `postgres` no publica puertos y ninguna línea de `ports` contiene `127.0.0.1` ni `localhost`. El script no modifica puertos, proxy ni firewall.

5. **Pruebas reales, documentación y alcance**
   - **Dado** `src/test/infrastructure/deploy-script.test.ts` y `src/test/infrastructure/docker-compose-production.test.ts`, **cuando** se ejecutan, **entonces** cubren los escenarios y contratos de la sección «Tests previstos» sin depender de Docker real ni de `/etc/openchurch`; limpian sus directorios temporales y no tocan el `docker` real.
   - **Dado** `docker-compose-smtp.test.ts` y `container-startup.test.ts`, **cuando** se ejecutan, **entonces** siguen en verde sin haber sido modificados ni debilitados.
   - **Dado** el proyecto completo, **cuando** el implementador ejecuta `npx vitest run src/test/infrastructure src/features/users/__tests__/docker-compose-smtp.test.ts`, `npm run test`, `npm run lint`, `npm run typecheck`, `npm run build` y `bash -n scripts/deploy.sh`, **entonces** todo queda en verde y los resultados reales se registran en este documento y en `memory.md`.
   - **Dado** el diff final, **entonces** solo se modifican/crean los archivos permitidos abajo; sin `git commit`. `README.md` documenta el archivo de entorno del servidor, las variables obligatorias/opcionales, los prompts ocultos (PostgreSQL, RustFS y Brevo SMTP relay), `chmod 600`, cómo ejecutar `./scripts/deploy.sh`, los puertos sin cambios, que el script no toca proxy/firewall/VM y el backup manual recomendado; `.env.example` refleja las variables del servidor (incluido Brevo) sin la línea `DATABASE_URL` ni la instrucción de copiarlo a `.env`.

### Tareas

- `[x]` **`T-248`** — Ajustar `docker-compose.yml` a variables del servidor según `D-116`:
  - `postgres.environment.POSTGRES_PASSWORD` → `${POSTGRES_PASSWORD:?Falta POSTGRES_PASSWORD en el entorno del servidor}`.
  - `rustfs.environment.RUSTFS_ACCESS_KEY`/`RUSTFS_SECRET_KEY` → `${RUSTFS_ACCESS_KEY_ID:?Falta RUSTFS_ACCESS_KEY_ID en el entorno del servidor}` y `${RUSTFS_SECRET_ACCESS_KEY:?Falta RUSTFS_SECRET_ACCESS_KEY en el entorno del servidor}`.
  - `app.environment.DATABASE_URL` → `postgresql://${POSTGRES_USER:-openchurch}:${POSTGRES_PASSWORD:?Falta POSTGRES_PASSWORD en el entorno del servidor}@postgres:5432/${POSTGRES_DB:-openchurch}?schema=public`; `RUSTFS_ACCESS_KEY_ID`/`RUSTFS_SECRET_ACCESS_KEY` con `:?` y sus mensajes.
  - **No tocar** puertos (`8000:3000`, `${RUSTFS_S3_PORT:-9000}:9000`, `${RUSTFS_CONSOLE_PORT:-9001}:9001`), `SMTP_*` (siguen pasando `SMTP_HOST`, `SMTP_PORT` 587, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`), `POSTGRES_USER`/`POSTGRES_DB`, `RUSTFS_ENDPOINT`/`BUCKET`/`REGION`, healthchecks, volúmenes, `rustfs-init` ni `depends_on`. No tocar `Dockerfile`, `scripts/start.sh` ni `mailer.ts`.
  - Actualizar `.env.example` como archivo de referencia del entorno del servidor (obligatorias, Brevo `smtp-relay.brevo.com`/587 con `SMTP_PASS` = SMTP key, opcionales; sin `DATABASE_URL`, sin «copiar a .env»).
- `[x]` **`T-249`** — Crear `scripts/deploy.sh` con el contenido de la sección 5 de `D-116` y `chmod +x scripts/deploy.sh`: validaciones de raíz, `docker`, `docker compose`, daemon; archivo `OPENCHURCH_ENV_FILE`/`/etc/openchurch/openchurch.env` (si existe: regular, legible, permisos `*00`, carga con `set -a; . …; set +a`); `ask_required` con `read -r -s` para `POSTGRES_PASSWORD`, `RUSTFS_ACCESS_KEY_ID`, `RUSTFS_SECRET_ACCESS_KEY`, `SMTP_PASS` y lectura visible para `SMTP_USER`/`SMTP_FROM`, salto si la variable ya existe, aborto si vacío/EOF, `SMTP_HOST=smtp-relay.brevo.com` por defecto; oferta de guardar solo las introducidas en `$ENV_FILE` (`chmod 600`, `umask 077`, `printf '%s=%q\n'`, sin tocar `.env` del repo); aviso de `./.env`; `up -d --build`, `ps`, `logs app --tail=40` y mensaje de seguimiento de logs. Sin tocar `scripts/start.sh`.
- `[x]` **`T-250`** — Crear los tests nuevos en `src/test/infrastructure/`:
  - `deploy-script.test.ts`: contrato estático (shebang bash, `set -eu`, `bash -n`, bit ejecutable, `read -r -s`, Brevo, comandos exigidos y prohibidos, sin `set -x` ni impresión de secretos, sin `.env`) + ejecución real con stubs temporales de `docker` en `PATH` e `input` por stdin: archivo `600` completo sin preguntas; todo exportado sin preguntas; prompts para DB/RustFS/Brevo y salida sin secretos; falta solo Brevo con `SMTP_HOST` por defecto; respuesta vacía → aborta sin `up`; EOF → aborta sin `up`; guardar `s` crea archivo `600` y segunda ejecución no pregunta; no guardar `n` no crea archivo; archivo `644` → aborta; docker ausente; `compose version`/`info` fallan; fuera de la raíz.
  - `docker-compose-production.test.ts`: puertos intactos (`8000:3000`, `9000`, `9001`, sin `127.0.0.1`), `:?` en las variables obligatorias, `DATABASE_URL` derivada de `POSTGRES_*`, ausencia de `rustfsadmin`/`POSTGRES_PASSWORD:-openchurch`/`DATABASE_URL:-`/`openchurch:openchurch@`, defaults opcionales y SMTP intactos, volúmenes y `restart` presentes.
  - No modificar `container-startup.test.ts`, `migration-idempotency.test.ts` ni `src/features/users/__tests__/docker-compose-smtp.test.ts`.
- `[x]` **`T-251`** — Documentación, compuertas y memoria:
  - Actualizar `README.md`: nueva sección de despliegue en la VM (`/etc/openchurch/openchurch.env` con `chmod 600` o variables exportadas, prompts ocultos de PostgreSQL/RustFS/Brevo SMTP relay y oferta de guardarlas, `./scripts/deploy.sh`, puertos sin cambios, proxy/firewall/VM fuera del script, `DATABASE_URL` derivada, logs con `docker compose logs -f app`, backup manual recomendado) y corregir la nota de `.env`/«Inicio rápido» que ya no aplica. Registrar los comandos reales ejecutados en este documento.
  - Ejecutar `npx vitest run src/test/infrastructure src/features/users/__tests__/docker-compose-smtp.test.ts`, `npm run test`, `npm run lint`, `npm run typecheck`, `npm run build` y `bash -n scripts/deploy.sh`; registrar resultados reales. Si hay Docker Compose disponible, ejecutar `docker compose config` sin variables (debe fallar con el mensaje `:?`) y con variables dummy (debe mostrar `DATABASE_URL` derivada), registrando el resultado sin valores reales.
  - Actualizar `memory.md` (estado, roadmap `F-24`, `D-116`, `Q-031`, bitácora) sin borrar historial; sin `git commit`.

### Entrega y verificación reales (`US-060`, 2026-12-26)

- **Implementado:**
  - `scripts/deploy.sh` (nuevo, `chmod +x`, `#!/usr/bin/env bash`, `set -eu`): valida raíz (`docker-compose.yml` + `Dockerfile`), `docker`, `docker compose` y `docker info`; carga `$OPENCHURCH_ENV_FILE`/`/etc/openchurch/openchurch.env` si existe (regular, legible, permisos `*00`, `set -a; . archivo; set +a`); pide con `read -r -s` las credenciales ocultas que falten (`POSTGRES_PASSWORD`, claves de RustFS, `SMTP_PASS`) y con lectura visible `SMTP_USER`/`SMTP_FROM`; `SMTP_HOST` por defecto `smtp-relay.brevo.com`; aborta sin `up` ante vacío/EOF/permisos abiertos; ofrece guardar solo lo introducido en `$ENV_FILE` (`umask 077`, `chmod 600`, `printf '%s=%q\n'`, sin duplicar ni tocar `.env`); avisa si existe `./.env` sin usarlo; ejecuta `docker compose up -d --build`, `ps`, `logs app --tail=40` y muestra `docker compose logs -f app`. Sin `down`, volúmenes, proxy, firewall ni VM.
  - `docker-compose.yml`: `${VAR:?Falta … en el entorno del servidor}` en `POSTGRES_PASSWORD`, `RUSTFS_ACCESS_KEY_ID`, `RUSTFS_SECRET_ACCESS_KEY` (en `postgres`, `rustfs` y `app`) y `DATABASE_URL` derivada `postgresql://${POSTGRES_USER:-openchurch}:${POSTGRES_PASSWORD:?…}@postgres:5432/${POSTGRES_DB:-openchurch}?schema=public`; puertos `8000:3000`, `9000`, `9001`, SMTP y opcionales intactos.
  - `.env.example` reescrito como referencia del entorno del servidor (obligatorias, Brevo SMTP relay, opcionales, ruta `/etc/openchurch/openchurch.env` `chmod 600`; sin `DATABASE_URL` ni «copiar a .env»).
  - Tests nuevos: `src/test/infrastructure/deploy-script.test.ts` (3 estáticos + 15 de ejecución real con stubs de `docker` y stdin simulado: archivo 600/400, entorno exportado, prompts DB/RustFS/Brevo sin filtrar secretos, `SMTP_HOST` por defecto, vacío/EOF, guardar `s` y segunda ejecución sin preguntas, no guardar `n`, permisos 644, docker ausente, compose/daemon caen, fuera de raíz, aviso `.env` sin leerlo) y `src/test/infrastructure/docker-compose-production.test.ts` (5 tests: puertos, `:?`, `DATABASE_URL`, ausencia de credenciales por defecto, opcionales/SMTP, volúmenes y `restart`). `container-startup.test.ts` y `docker-compose-smtp.test.ts` no se modificaron y siguen en verde.
  - `README.md` actualizado (despliegue en la VM, entorno del servidor, prompts de PostgreSQL/RustFS/Brevo, puertos/proxy, backup manual, inicio rápido y correo) y este documento/memoria.
- **Comandos y resultados reales:**
  - `npx vitest run src/test/infrastructure src/features/users/__tests__/docker-compose-smtp.test.ts` → **5 archivos / 40 tests en verde** (23 nuevos + 17 existentes de infraestructura/SMTP).
  - `npm run test` → **262 archivos / 1464 tests**: **1463 en verde y 1 fallo ajeno en `src/features/projects/presentation/__tests__/projects-components.test.tsx:248`** (`expect(alert).toHaveFocus()`, prueba de foco tras rechazo de acción) en tres ejecuciones completas consecutivas. Esa misma prueba, ya documentada como intermitente en la bitácora de `US-059`, pasa aislada **12/12** y junto a `src/test/infrastructure` **50/50**; no se tocó el test ni el componente por estar fuera de alcance y no deberse al cambio de compose. Queda declarado como limitación/riesgo honesto.
  - `npm run lint` → exit 0 (sin errores).
  - `npm run typecheck` → exit 0 (sin errores).
  - `npm run build` → exit 0 (Next 16.5.3, `✓ Compiled successfully in 2.2s`, `Finished TypeScript in 8.3s`, rutas `ƒ` y `ƒ Proxy (Middleware)`).
  - `bash -n scripts/deploy.sh` → exit 0.
  - `docker compose config` sin variables sensibles → exit 1 con `required variable POSTGRES_PASSWORD is missing a value: Falta POSTGRES_PASSWORD en el entorno del servidor` (y equivalentes de RustFS). Con variables dummy → exit 0; `DATABASE_URL` derivada `postgresql://openchurch:dummy-pg@postgres:5432/openchurch?schema=public` y puertos publicados `8000`, `9000`, `9001` (según `docker compose config`; sin valores reales).
- **Archivos creados:** `scripts/deploy.sh`, `src/test/infrastructure/deploy-script.test.ts`, `src/test/infrastructure/docker-compose-production.test.ts`; `.env.example` existía y se reescribió (modificado). **Modificados:** `docker-compose.yml`, `.env.example`, `README.md`, `docs/features/024-despliegue-produccion-vm.md`, `memory.md`. Sin cambios en `Dockerfile`, `scripts/start.sh`, `src/features/users/data/mailer.ts`, `prisma/**`, código de aplicación, `package.json`/lock, `.gitignore`, `AGENTS.md` ni proxy/firewall. Sin `git commit`. Historia **no aprobada**: queda pendiente de revisión.

### Archivos permitidos/esperados

- **Nuevos:**
  - `scripts/deploy.sh` (con `chmod +x`)
  - `src/test/infrastructure/deploy-script.test.ts`
  - `src/test/infrastructure/docker-compose-production.test.ts`
- **Modificados:**
  - `docker-compose.yml` (solo las líneas de `T-248`; puertos intactos)
  - `.env.example`
  - `README.md`
  - `docs/features/024-despliegue-produccion-vm.md` (este documento)
  - `memory.md`
- **Prohibido tocar:** `Dockerfile`, `scripts/start.sh`, `src/features/users/data/mailer.ts`, `prisma/**`, `src/**` de aplicación y tests ajenos (incluidos `src/test/infrastructure/container-startup.test.ts`, `migration-idempotency.test.ts` y `src/features/users/__tests__/docker-compose-smtp.test.ts`), `src/app/**`, `package.json`/`package-lock.json`, dependencias, `.gitignore`, `AGENTS.md`, docs históricos, proxy/firewall de la VM; sin `git commit`.

### Supuestos registrados (`Q-031`)

- **`Q-031` (US-060):** (a) **Brevo por SMTP relay** (`smtp-relay.brevo.com:587`, usuario de la cuenta y SMTP key en `SMTP_PASS`) con las variables actuales y sin tocar `mailer.ts`; si el usuario prefiere la API HTTP de Brevo, será otra historia (cambio de mailer y variables). (b) El script **pregunta de forma oculta** solo lo que falte y **ofrece guardar** lo introducido en `$ENV_FILE` (por defecto `/etc/openchurch/openchurch.env`, fuera del repo, `chmod 600`, respuesta por defecto sí; si no hay entrada, no guarda); no reescribe ni duplica líneas previas del archivo. (c) `POSTGRES_USER`/`POSTGRES_DB` no se preguntan (defaults `openchurch`/`openchurch`); `DATABASE_URL` se deriva siempre de `POSTGRES_*` y no se admite override. (d) No se usa `--pull always` para evitar actualizaciones implícitas de `rustfs/rustfs:latest` y `alpine:3.24`; no se automatizan copias de seguridad (solo se documenta el comando manual); la VM y el proxy del host (NAT) quedan fuera del alcance.

### Notas de honestidad para el implementador/revisor

- Esta planificación es solo documental (solo lectura de código; creado este documento y actualizada `memory.md`); no se tocaron `docker-compose.yml`, `scripts/`, `mailer.ts`, tests ni código.
- Se comprobó la sintaxis de interpolación `${VAR:?…}` y la anidación de `DATABASE_URL` con `docker compose -f /tmp/ctest/c.yml config` (Compose 5.8.1) usando variables dummy en `/tmp`; no se desplegó nada en la VM ni se levantaron contenedores. También se verificó en bash local que `read -r -s` con stdin por pipe devuelve el valor sin eco y que la expansión indirecta `${!name:-}` y `printf '%s=%q\n'` funcionan.
- En la implementación, verificar con `bash -n` y los tests con stubs; los tests no deben invocar Docker real ni asumir que `/etc/openchurch/openchurch.env` existe (usar `OPENCHURCH_ENV_FILE` temporal y limpiar el entorno del proceso hijo). El ocultamiento en TTY se garantiza por `read -r -s`; no se prueba eco en una pseudo-terminal real (limitación honesta).
- `F-LEGAL — Privacidad, términos, consentimientos y publicación` sigue siendo la última funcionalidad y no bloquea esta historia.

### Referencias

- Petición del usuario (2026-12-26) en la sección «Objetivo» de este documento, incluida la ampliación sobre pedir contraseñas de la DB, almacenamiento y Brevo.
- `docker-compose.yml`, `Dockerfile`, `scripts/start.sh`, `.env.example`, `.gitignore`, `README.md`, `src/features/users/data/mailer.ts` (estado real inspeccionado el 2026-12-26).
- `src/test/infrastructure/container-startup.test.ts` (patrón de stubs temporales con `spawnSync` y `PATH`), `src/features/users/__tests__/docker-compose-smtp.test.ts` (contrato SMTP que debe permanecer).
- `docs/features/022-recuperacion-migracion-fallida-docker.md` (contexto de `start.sh` y despliegue Docker en el VPS).
- Documentación de Docker Compose sobre interpolación de variables (`${VAR:?err}`, valores anidados), verificada en local con Docker Compose 5.8.1; documentación de Brevo sobre SMTP relay (`smtp-relay.brevo.com`, puerto 587, usuario y SMTP key).
- `AGENTS.md`: stack Docker/PostgreSQL/RustFS, reglas de alcance estricto y tests honestos; `F-LEGAL` siempre al final.
