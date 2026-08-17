import { Module } from '@nestjs/common';
import { RoutesController } from './presentation/routes.controller';
import { RouteService } from './application/route.service';
import { GoogleRoutesProvider } from './infrastructure/providers/google/google-routes.adapter';
import { OSRMRoutingProvider } from './infrastructure/providers/osrm/osrm-routing.adapter';
import { RoutingProviderRegistry } from './infrastructure/providers/routing-provider-registry';

@Module({
  imports: [],
  controllers: [RoutesController],
  providers: [
    RouteService,
    GoogleRoutesProvider,
    OSRMRoutingProvider,
    RoutingProviderRegistry,
    {
      provide: 'INIT_ROUTING_PROVIDERS',
      useFactory: (google: GoogleRoutesProvider, osrm: OSRMRoutingProvider, registry: RoutingProviderRegistry) => {
        registry.registerAll([google, osrm]);
        return true;
      },
      inject: [GoogleRoutesProvider, OSRMRoutingProvider, RoutingProviderRegistry],
    },
  ],
  exports: [RouteService, RoutingProviderRegistry],
})
export class RoutingModule {}
