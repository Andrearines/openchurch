#!/bin/sh
set -e

echo "[OpenChurch] Aplicando migraciones de PostgreSQL…"
npx prisma migrate deploy

echo "[OpenChurch] Generando el cliente de Prisma…"
npx prisma generate

echo "[OpenChurch] Iniciando la aplicación en el puerto ${PORT:-3000}…"
exec npm run start
