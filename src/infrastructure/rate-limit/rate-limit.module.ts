import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RateLimitService } from '../redis/rate-limit.service';
import { RateLimitGuard } from './rate-limit.guard';

@Module({
  imports: [ConfigService],
  providers: [RateLimitService, RateLimitGuard],
  exports: [RateLimitService, RateLimitGuard],
})
export class RateLimitModule {}
