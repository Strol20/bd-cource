#!/bin/sh
set -e

echo "[entrypoint] Застосування міграцій..."
npx prisma migrate deploy

# Seed очищає таблиці (TRUNCATE), тому за замовчуванням вимкнений
if [ "$SEED_ON_START" = "true" ]; then
  echo "[entrypoint] Наповнення БД тестовими даними..."
  npm run seed
fi

exec "$@"
