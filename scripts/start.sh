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
