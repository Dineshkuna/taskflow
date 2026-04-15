#!/bin/sh
set -e

echo "Running database migrations..."
migrate -path ./migrations -database "$DATABASE_URL" up

echo "Seeding database..."
# Only seed if users table is empty
PGPASSWORD=$(echo "$DATABASE_URL" | sed 's/.*:\(.*\)@.*/\1/') \
psql "$DATABASE_URL" -c "SELECT COUNT(*) FROM users;" 2>/dev/null | grep -q " 0" && \
  psql "$DATABASE_URL" -f ./seed.sql || echo "Seed skipped (data already exists)"

echo "Starting TaskFlow API..."
exec ./taskflow-api
