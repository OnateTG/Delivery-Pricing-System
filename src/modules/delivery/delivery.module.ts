import { Module } from '@nestjs/common';
import { DeliveryController } from './interfaces/delivery.controller';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { RoutingModule } from '../routing/routing.module';
import { ZoneEngine } from './application/zone.engine';
import { PricingEngine } from './application/pricing.engine';
import { QuoteService } from './application/quote.service';

@Module({
  imports: [DatabaseModule, RoutingModule],
  controllers: [DeliveryController],
  providers: [ZoneEngine, PricingEngine, QuoteService],
})
export class DeliveryModule {}
