<<<<<<< HEAD
# Hyperlocal Food Delivery & Real-Time Order Tracking Platform

Customers order food, kitchens prepare it, riders deliver it, and everyone sees the order status live.

## Stack
Next.js, React, Tailwind, Express, TypeScript, PostgreSQL (Prisma), Redis, Socket.io, Docker Compose, GitHub Actions, Jest.

## Features
- JWT access token + refresh token rotation, RBAC (CUSTOMER, RESTAURANT, RIDER)
- Restaurants, menus, server-side cart pricing, transactional order placing
- Order status flow with live Socket.io updates
- Signed payment webhook, rate limiting, structured request logging
- Redis caching with PostgreSQL fallback
- OpenAPI docs at `/api-docs`

## Project structure
```
backend/    API, Prisma schema, tests, openapi.yaml, Dockerfile
frontend/   Next.js app (login, customer, kitchen, rider)
docs/       ARCHITECTURE.md (diagrams), RUNBOOK.md
docker-compose.yml
.github/workflows/ci.yml
```

## Local setup
1. Install Node 20+, PostgreSQL. Create database `major_db`.
2. Backend:
```bash
cd backend
npm install
cp .env.example .env    # fill values
npx prisma migrate dev
npx prisma generate
npm run dev
```
3. Frontend:
```bash
cd frontend
npm install
npm run dev
```

## Environment variables (backend)
```
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/major_db"
JWT_SECRET="..."
JWT_REFRESH_SECRET="..."
WEBHOOK_SECRET="..."
REDIS_URL="redis://localhost:6379"
FRONTEND_URL="http://localhost:3000"
PORT=5001
```
Frontend: `NEXT_PUBLIC_API_URL=http://localhost:5001`

## Docker
```bash
docker compose up --build
```
Frontend http://localhost:3000, API http://localhost:5001, docs http://localhost:5001/api-docs.

## Tests
```bash
cd backend && npm test
```

## Seed data
No seed script is required. Register a RESTAURANT, CUSTOMER and RIDER user from the UI, create a restaurant and menu in the Kitchen page, then order as the customer.

## Documentation
- API: `/api-docs` (backend/openapi.yaml)
- Architecture, ER diagram: docs/ARCHITECTURE.md
- Operations: docs/RUNBOOK.md
=======
# food-delivery-platform
>>>>>>> 802a9d60781f98029e53732777d5a05ebd0061d0
