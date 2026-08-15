# geopricer

Provider-agnostic, ecommerce-agnostic Delivery Infrastructure API.

Codename: `geopricer`

## Overview

This platform provides delivery pricing as a service. It is:
- Provider-agnostic (Google, Geoapify, LocationIQ, OSRM)
- Ecommerce-agnostic
- Currency-generic (ISO 4217)
- Geography-generic (merchant-configured)

Nigeria / Rivers State / Port Harcourt / NGN appear only in dev fixtures.

## Getting Started

```bash
cp .env.example .env
npm install
docker compose up -d
npm run start:dev
```

Open http://localhost:3000/health to verify.

## Documentation

- `PLAN.md` — architecture and implementation plan
- `openapi.yaml` — API contract

## Stack

- TypeScript / Node.js >= 20
- NestJS
- PostgreSQL 16 + PostGIS
- Drizzle ORM
- Redis 7
- Zod
- Pino
- OpenTelemetry (optional)
- Vitest + Supertest + Testcontainers

## License

UNLICENSED — private repository