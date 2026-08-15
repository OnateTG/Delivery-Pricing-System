import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './infra/db/migrations',
  schema: './src/infrastructure/database/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL || 'postgres://geopricer:geopricer_dev@localhost:5432/geopricer',
  },
});