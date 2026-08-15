import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Module({
  providers: [
    {
      provide: 'OTEL_ENABLED',
      useFactory: (config: ConfigService) => config.get<string>('OTEL_ENABLED') === 'true',
      inject: [ConfigService],
    },
  ],
  exports: ['OTEL_ENABLED'],
})
export class ObservabilityModule {}