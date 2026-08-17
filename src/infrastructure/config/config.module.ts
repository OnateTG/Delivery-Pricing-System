import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  APP_NAME: z.string().default('geopricer'),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  GOOGLE_SERVER_KEY: z.string().optional(),
  GOOGLE_BROWSER_KEY: z.string().optional(),
  GOOGLE_PLACES_BASE_URL: z.string().url().default('https://places.googleapis.com/v1'),
  GOOGLE_ROUTES_BASE_URL: z.string().url().default('https://routes.googleapis.com/directions/v2'),
  GEOAPIFY_API_KEY: z.string().optional(),
  LOCATIONIQ_API_KEY: z.string().optional(),
  API_KEY_HASH_SECRET: z.string().min(1),
  HMAC_SECRET: z.string().min(1),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  ROUTE_CACHE_TTL_PRICING: z.coerce.number().default(86400),
  ROUTE_CACHE_TTL_ETA: z.coerce.number().default(900),
  ROUTE_COORDINATE_PRECISION: z.coerce.number().default(5),
  AUTOCOMPLETE_MIN_QUERY_LENGTH: z.coerce.number().default(3),
  AUTOCOMPLETE_DEBOUNCE_MS: z.coerce.number().default(250),
  AUTOCOMPLETE_MAX_RESULTS: z.coerce.number().default(5),
  AUTOCOMPLETE_SESSION_IDLE_TIMEOUT_MS: z.coerce.number().default(120000),
  OTEL_ENABLED: z.enum(['true', 'false']).default('false'),
  OTEL_EXPORTER_JAEGER_ENDPOINT: z.string().url().default('http://localhost:14268/api/traces'),
  PROMETHEUS_ENABLED: z.enum(['true', 'false']).default('false'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(60),
  RATE_LIMIT_QUOTE_MAX_REQUESTS: z.coerce.number().default(30),
  PROVIDER_HTTP_TIMEOUT_MS: z.coerce.number().default(10000),
  PROVIDER_HTTP_MAX_RETRIES: z.coerce.number().default(3),
  PROVIDER_HTTP_RETRY_INITIAL_DELAY_MS: z.coerce.number().default(500),
  PROVIDER_HTTP_RETRY_MAX_DELAY_MS: z.coerce.number().default(5000),
});

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (env) => envSchema.parse(env),
    }),
  ],
  providers: [ConfigService],
  exports: [ConfigService],
})
export class AppConfigModule {}