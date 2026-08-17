import { Module } from '@nestjs/common';
import { LocationsController } from './interfaces/locations.controller';
import { LocationService } from './application/location.service';
import { GoogleLocationProvider } from './infrastructure/providers/google/google-location.adapter';
import { GeoapifyLocationProvider } from './infrastructure/providers/geoapify/geoapify-location.adapter';
import { LocationIQLocationProvider } from './infrastructure/providers/locationiq/locationiq-location.adapter';
import { ProviderRegistry } from './infrastructure/providers/provider-registry';

@Module({
  imports: [],
  controllers: [LocationsController],
  providers: [
    LocationService,
    GoogleLocationProvider,
    GeoapifyLocationProvider,
    LocationIQLocationProvider,
    ProviderRegistry,
    {
      provide: 'INIT_LOCATION_PROVIDERS',
      useFactory: (google: GoogleLocationProvider, geoapify: GeoapifyLocationProvider, locationiq: LocationIQLocationProvider, registry: ProviderRegistry) => {
        registry.registerAll([google, geoapify, locationiq]);
        return true;
      },
      inject: [GoogleLocationProvider, GeoapifyLocationProvider, LocationIQLocationProvider, ProviderRegistry],
    },
  ],
  exports: [LocationService, ProviderRegistry],
})
export class LocationsModule {}
