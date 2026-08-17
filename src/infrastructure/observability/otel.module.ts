import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MetricsService } from './metrics.service';

@Module({
  providers: [
    {
      provide: 'OTEL_ENABLED',
      useFactory: (config: ConfigService) => config.get<string>('OTEL_ENABLED') === 'true',
      inject: [ConfigService],
    },
    MetricsService,
  ],
  exports: ['OTEL_ENABLED', MetricsService],
})
export class ObservabilityModule {}