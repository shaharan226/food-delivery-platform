# Tiffinly — Hyperlocal Food Delivery Platform

A full-stack food delivery application with customer ordering, restaurant kitchen management, rider delivery workflow and real-time order tracking.

## Technology Stack

- Frontend: Next.js, React, TypeScript, Tailwind CSS
- Backend: Node.js, Express, TypeScript
- Database: PostgreSQL, Prisma ORM
- Cache: Redis
- Real-time: Socket.IO
- Testing: Jest
- API Documentation: OpenAPI / Swagger
- Deployment: Docker Compose
- CI: GitHub Actions

## Features

- JWT authentication and refresh token rotation
- Role-based access control
- Restaurant and menu management
- Transactional order creation and server-side pricing
- Real-time order status updates
- Signed payment webhook endpoint
- Rate limiting and structured logging
- Redis caching with database fallback

## Project Structure

- `backend/` — API, database schema and tests
- `frontend/` — Next.js application
- `docs/` — Architecture and runbook
- `.github/workflows/` — CI workflow
- `docker-compose.yml` — Multi-service configuration

## Local Setup

Backend:

```bash
cd backend
npm install
```

Configure `backend/.env` using `backend/.env.example`, then:

```bash
npx prisma migrate dev
npx prisma generate
npm run dev
```

Frontend, in another terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5001
```

Then run:

```bash
npm run dev
```

## Docker Setup

From the project root:

```powershell
Copy-Item .env.example .env
```

Replace placeholder secrets in `.env`, then:

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:5001
- API documentation: http://localhost:5001/api-docs

## Testing

Backend:

```bash
cd backend
npm run build
npm test -- --runInBand
```

Frontend:

```bash
cd frontend
npm run lint
npm run build
```

## Documentation

- API: `backend/openapi.yaml`
- Architecture and ER diagram: `docs/ARCHITECTURE.md`
- Operations and deployment: `docs/RUNBOOK.md`
- CI workflow: `.github/workflows/ci.yml`

Never commit real environment secrets.