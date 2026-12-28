# Operations & Scaling Runbook

## 1. Deployment

### With Docker Compose
```bash
docker compose up --build -d
```
Services: `db` (PostgreSQL 17), `redis`, `backend` (port 5001), `frontend` (port 3000). The backend container runs `prisma migrate deploy` on start.

Before production, change in `docker-compose.yml`: `JWT_SECRET`, `JWT_REFRESH_SECRET`, `WEBHOOK_SECRET`, the database password, and set `FRONTEND_URL` to the real frontend URL.

### Without Docker
```bash
cd backend && npm ci && npx prisma migrate deploy && npm run build && npm start
cd frontend && npm ci && npm run build && npm start
```

### CI/CD
`.github/workflows/ci.yml` runs on every push: install, Prisma generate, migrate, build, Jest tests (backend), and lint + build (frontend).

## 2. Database migrations

- Development: `npx prisma migrate dev --name <change>`
- Production: `npx prisma migrate deploy` (applies committed migrations only)
- Never edit an applied migration; add a new one.
- Rollback: restore from a backup taken before the migration.

## 3. Backup and restore

```bash
# backup
pg_dump -U postgres -d major_db -F c -f backup_$(date +%F).dump
# restore
pg_restore -U postgres -d major_db --clean backup_YYYY-MM-DD.dump
```
With Docker: `docker compose exec db pg_dump -U postgres major_db > backup.sql`.
Schedule a daily backup and keep at least 7 copies. Test a restore regularly.

## 4. Monitoring and logs

Each request is logged as one JSON line (`time`, `method`, `url`, `status`, `ms`). Check with `docker compose logs -f backend`. Watch for rising `ms`, many 401/429 responses, and 5xx.

## 5. Performance tuning

- Redis caches restaurant list and menus (60s TTL). Increase the TTL for read-heavy traffic.
- Composite indexes cover the main queries (orders by restaurant and status, by customer, by rider).
- Check slow queries with `EXPLAIN ANALYZE`.
- Tune the Prisma/pg connection pool size to the database limits.
- Rate limits are in `src/middleware/rateLimit.ts`.

## 6. Scaling

- Run several backend containers behind a load balancer.
- Socket.io across several instances needs the Redis adapter (`@socket.io/redis-adapter`) so events reach all clients.
- Use managed PostgreSQL with read replicas for heavy read load.

## 7. Troubleshooting

| Problem | Check |
|---|---|
| `P1000` auth failed | `DATABASE_URL` password |
| Frontend "Failed to fetch" | backend running, `FRONTEND_URL` matches frontend port (CORS) |
| 429 responses | rate limit reached, wait |
| Webhook 401 | `WEBHOOK_SECRET` and signature of the raw body |
| No cache effect | `REDIS_URL` set and Redis running |