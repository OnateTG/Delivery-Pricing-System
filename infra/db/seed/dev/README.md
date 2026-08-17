# Database Seeds

## Fixtures-only policy

Fixtures exist solely for local development and smoke tests.
They use Nigeria / Rivers State / Port Harcourt / NGN as **example data only**.
No country, currency, or geographic literals appear in core domain logic.

## Running the seed

```bash
npm run db:seed
```

Requires `DATABASE_URL` in `.env`.

## Available fixtures

- `nigeria-rivers.fixture.ts` — merchant, fulfillment locations, zones, and pricing rules for Port Harcourt, Rivers State, Nigeria.