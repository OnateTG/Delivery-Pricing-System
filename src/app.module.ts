import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './modules/health/health.module';
import { AppConfigModule } from './infrastructure/config/config.module';
import { LoggerModule } from './infrastructure/logger/logger.module';
import { ObservabilityModule } from './infrastructure/observability/otel.module';
import { DatabaseModule } from './infrastructure/database/database.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { LocationsModule } from './modules/locations/locations.module';
import { RoutingModule } from './modules/routing/routing.module';
import { DeliveryModule } from './modules/delivery/delivery.module';
import { AdminModule } from './modules/admin/admin.module';
import { RateLimitModule } from './infrastructure/rate-limit/rate-limit.module';

@Module({
  imports: [
    AppConfigModule,
    LoggerModule,
    ObservabilityModule,
    DatabaseModule,
    RedisModule,
    RateLimitModule,
    HealthModule,
    LocationsModule,
    RoutingModule,
    DeliveryModule,
    AdminModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
