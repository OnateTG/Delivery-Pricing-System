import { Controller, Post, Body, UseGuards, UseInterceptors, Req, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { LocationService } from '../application/location.service';
import { validateBody } from '../../../infrastructure/validation/validation.middleware';
import { SearchLocationsSchema } from './dto/search-locations.dto';
import { ResolveSelectionSchema } from './dto/resolve-selection.dto';
import { GeocodeSchema } from './dto/geocode.dto';
import { ReverseGeocodeSchema } from './dto/reverse-geocode.dto';
import { ValidateLocationSchema } from './dto/validate-location.dto';
import { ApiKeyGuard } from '../../../infrastructure/security/auth.guard';
import { TenantGuard } from '../../../infrastructure/security/tenant.guard';
import { RolesGuard } from '../../../infrastructure/security/roles.guard';
import { IdempotencyInterceptor } from '../../../infrastructure/security/idempotency.interceptor';

@ApiTags('locations')
@Controller('v1/locations')
@UseGuards(ApiKeyGuard, TenantGuard, RolesGuard)
@UseInterceptors(IdempotencyInterceptor)
@ApiBearerAuth()
export class LocationsController {
  constructor(private readonly locationService: LocationService) {}

  @Post('search')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Search for locations using the configured provider' })
  @ApiResponse({ status: 200, description: 'Location suggestions returned' })
  @ApiResponse({ status: 404, description: 'No results found' })
  @ApiResponse({ status: 503, description: 'Location provider unavailable' })
  async search(@Req() req: any, @Body() body: any) {
    const dto = validateBody(SearchLocationsSchema, body);
    return this.locationService.search(dto);
  }

  @Post('resolve-selection')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resolve a selected location suggestion to a normalized location' })
  @ApiResponse({ status: 200, description: 'Normalized location returned' })
  @ApiResponse({ status: 409, description: 'Ambiguous location' })
  @ApiResponse({ status: 503, description: 'Location provider unavailable' })
  async resolveSelection(@Req() req: any, @Body() body: any) {
    const dto = validateBody(ResolveSelectionSchema, body);
    return this.locationService.resolveSelection(dto);
  }

  @Post('geocode')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Geocode an address to coordinates' })
  @ApiResponse({ status: 200, description: 'Normalized location returned' })
  @ApiResponse({ status: 404, description: 'No results found' })
  @ApiResponse({ status: 503, description: 'Location provider unavailable' })
  async geocode(@Req() req: any, @Body() body: any) {
    const dto = validateBody(GeocodeSchema, body);
    return this.locationService.geocode(dto);
  }

  @Post('reverse')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reverse geocode coordinates to an address' })
  @ApiResponse({ status: 200, description: 'Normalized location returned' })
  @ApiResponse({ status: 404, description: 'No results found' })
  @ApiResponse({ status: 503, description: 'Location provider unavailable' })
  async reverse(@Req() req: any, @Body() body: any) {
    const dto = validateBody(ReverseGeocodeSchema, body);
    return this.locationService.reverseGeocode({
      latitude: dto.latitude,
      longitude: dto.longitude,
    });
  }

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate a location' })
  @ApiResponse({ status: 200, description: 'Validation result returned' })
  @ApiResponse({ status: 422, description: 'Invalid location' })
  @ApiResponse({ status: 503, description: 'Location provider unavailable' })
  async validate(@Req() req: any, @Body() body: any) {
    const dto = validateBody(ValidateLocationSchema, body);
    const location = {
      provider: 'google',
      providerReference: dto.providerReference ?? '',
      formattedAddress: dto.formattedAddress ?? '',
      coordinates: dto.coordinates ?? { latitude: 0, longitude: 0 },
      confidence: 'high' as const,
      provenance: 'provider_autocomplete' as const,
      confirmed: false,
      components: {},
    };
    return this.locationService.validate(location);
  }
}
