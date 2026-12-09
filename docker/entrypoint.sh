#!/bin/sh
set -e
echo "Applying database migrations..."
npx prisma migrate deploy
if [ "$RUN_SEED" = "true" ]; then
  echo "Seeding demonstration content..."
  npx tsx prisma/seed.ts
fi
exec "$@"
