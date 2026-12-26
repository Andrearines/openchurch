#!/usr/bin/env bash
set -eu

# Despliegue de OpenChurch dentro de la VM: valida el entorno, pide de forma
# oculta las credenciales que falten y re-despliega con docker compose.
# No crea la VM, no toca el proxy del host ni el firewall y no borra volúmenes
# ni datos. No lee ni escribe .env en el proyecto.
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
ask_required BREVO_API_KEY "Clave API de Brevo (API key)" hidden
ask_required SMTP_FROM "Remitente verificado (SMTP_FROM)" plain

if [ "${#PROMPTED_VARS[@]}" -gt 0 ]; then
  answer=""
  printf '[OpenChurch] ¿Guardar las credenciales introducidas en %s (chmod 600) para no pedirlas de nuevo? [S/n] ' "$ENV_FILE" >&2
  if ! IFS= read -r answer; then
    answer="n"
    printf '\n' >&2
  fi
  case "${answer:-s}" in
    s|S|si|sí|Si|Sí|y|Y|"")
      env_dir="$(dirname -- "$ENV_FILE")"
      saved=1
      if ! mkdir -p -- "$env_dir" 2>/dev/null; then
        saved=0
      fi
      umask 077
      if [ "$saved" -eq 1 ] && [ ! -e "$ENV_FILE" ]; then
        if ! printf '# Entorno de OpenChurch (generado por scripts/deploy.sh)\n' > "$ENV_FILE" 2>/dev/null; then
          saved=0
        fi
      fi
      if [ "$saved" -eq 1 ] && ! chmod 600 -- "$ENV_FILE" 2>/dev/null; then
        saved=0
      fi
      if [ "$saved" -eq 1 ]; then
        for name in "${PROMPTED_VARS[@]}"; do
          if ! printf '%s=%q\n' "$name" "${!name}" >> "$ENV_FILE" 2>/dev/null; then
            saved=0
            break
          fi
        done
      fi
      if [ "$saved" -eq 1 ]; then
        printf '[OpenChurch] Credenciales guardadas en %s (chmod 600).\n' "$ENV_FILE"
      else
        printf '[OpenChurch] Aviso: no se pudieron guardar las credenciales en %s; se usarán solo en esta ejecución.\n' "$ENV_FILE" >&2
      fi
      ;;
    *)
      printf '[OpenChurch] Las variables introducidas se usarán solo en esta ejecución (no se guardaron).\n'
      ;;
  esac
fi

if [ -e .env ]; then
  printf '[OpenChurch] Aviso: existe .env en la raíz del proyecto; este script no lo usa (los secretos viven en %s o en el entorno del servidor).\n' "$ENV_FILE" >&2
fi

printf '[OpenChurch] Reconstruyendo la imagen y levantando los contenedores…\n'
docker compose up -d --build

printf '[OpenChurch] Estado de los contenedores:\n'
docker compose ps

printf '[OpenChurch] Últimas líneas del log de la aplicación:\n'
docker compose logs app --tail=40

printf '[OpenChurch] Despliegue completado. Para seguir los logs: docker compose logs -f app\n'
