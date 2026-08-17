import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, UseInterceptors, HttpCode, HttpStatus, Req, Inject } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiQuery } from '@nestjs/swagger';
import { eq, desc, and } from 'drizzle-orm';
import { ApiKeyGuard } from '../../../infrastructure/security/auth.guard';
import { TenantGuard } from '../../../infrastructure/security/tenant.guard';
import { RolesGuard, Roles } from '../../../infrastructure/security/roles.guard';
import { IdempotencyInterceptor } from '../../../infrastructure/security/idempotency.interceptor';
import { organizations } from '../../../infrastructure/database/schema/organizations';
import { merchants } from '../../../infrastructure/database/schema/merchants';
import { fulfillmentLocations } from '../../../infrastructure/database/schema/fulfillment-locations';
import { deliveryZones } from '../../../infrastructure/database/schema/delivery-zones';
import { deliveryPricingRules } from '../../../infrastructure/database/schema/delivery-pricing-rules';
import { deliveryQuotes } from '../../../infrastructure/database/schema/delivery-quotes';
import { providerUsageDaily } from '../../../infrastructure/database/schema/provider-usage-daily';
import { providerCallAudit } from '../../../infrastructure/database/schema/provider-call-audit';
import { validateBody } from '../../../infrastructure/validation/validation.middleware';
import { CreateOrganizationSchema, UpdateOrganizationSchema } from './dto/organization.dto';
import { CreateMerchantSchema, UpdateMerchantSchema } from './dto/merchant.dto';
import { CreateFulfillmentLocationSchema, UpdateFulfillmentLocationSchema } from './dto/fulfillment-location.dto';
import { CreateZoneSchema, UpdateZoneSchema } from './dto/zone.dto';
import { CreatePricingRuleSchema, UpdatePricingRuleSchema } from './dto/pricing-rule.dto';
import { CredentialRotationService } from '../application/credential-rotation.service';
import { RouteService } from '../../routing/application/route.service';

@ApiTags('admin')
@Controller('v1/admin')
@UseGuards(ApiKeyGuard, TenantGuard, RolesGuard)
@UseInterceptors(IdempotencyInterceptor)
@ApiBearerAuth()
export class AdminController {
  constructor(
    @Inject('DATABASE_CONNECTION') private readonly db: any,
    private readonly credentialRotation: CredentialRotationService,
    private readonly routeService: RouteService,
  ) {}

  @Get('organizations')
  @HttpCode(HttpStatus.OK)
  @Roles('admin')
  @ApiOperation({ summary: 'List all organizations' })
  async listOrganizations(@Req() req: any) {
    if (req.merchantRole === 'consumer') {
      const merchant = await this.db.select().from(merchants).where(eq(merchants.id, req.merchantId)).limit(1);
      if (merchant.length === 0) return [];
      return this.db.select().from(organizations).where(eq(organizations.id, merchant[0].organizationId)).limit(100);
    }
    return this.db.select().from(organizations).limit(100);
  }

  @Post('organizations')
  @HttpCode(HttpStatus.CREATED)
  @Roles('admin')
  @ApiOperation({ summary: 'Create an organization' })
  async createOrganization(@Body() body: any) {
    const dto = validateBody(CreateOrganizationSchema, body);
    const [org] = await this.db.insert(organizations).values({
      name: dto.name,
      description: dto.description,
    }).returning();
    return org;
  }

  @Get('organizations/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get organization by ID' })
  @ApiParam({ name: 'id', description: 'Organization ID' })
  async getOrganization(@Param('id') id: string) {
    const result = await this.db.select().from(organizations).where(eq(organizations.id, id)).limit(1);
    return result[0];
  }

  @Put('organizations/:id')
  @HttpCode(HttpStatus.OK)
  @Roles('admin')
  @ApiOperation({ summary: 'Update organization' })
  @ApiParam({ name: 'id', description: 'Organization ID' })
  async updateOrganization(@Param('id') id: string, @Body() body: any) {
    const dto = validateBody(UpdateOrganizationSchema, body);
    const updates: any = {};
    if (dto.name !== undefined) updates.name = dto.name;
    if (dto.description !== undefined) updates.description = dto.description;
    if (dto.status !== undefined) updates.status = dto.status;

    const [org] = await this.db.update(organizations).set(updates).where(eq(organizations.id, id)).returning();
    return org;
  }

  @Delete('organizations/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('admin')
  @ApiOperation({ summary: 'Delete organization' })
  @ApiParam({ name: 'id', description: 'Organization ID' })
  async deleteOrganization(@Param('id') id: string) {
    await this.db.delete(organizations).where(eq(organizations.id, id));
  }

  @Get('merchants')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List all merchants' })
  async listMerchants(@Req() req: any) {
    const merchantId = req.merchantId;
    const result = await this.db.select().from(merchants).where(eq(merchants.id, merchantId)).limit(1);
    return result;
  }

  @Post('merchants')
  @HttpCode(HttpStatus.CREATED)
  @Roles('admin')
  @ApiOperation({ summary: 'Create a merchant' })
  async createMerchant(@Body() body: any) {
    const dto = validateBody(CreateMerchantSchema, body);
    const [merchant] = await this.db.insert(merchants).values({
      name: dto.name,
      defaultCountryCode: dto.defaultCountryCode,
      defaultCurrency: dto.defaultCurrency,
      distanceUnit: dto.distanceUnit,
      geographicBias: dto.geographicBias ?? '{}',
      organizationId: dto.organizationId,
    }).returning();
    return merchant;
  }

  @Get('merchants/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get merchant by ID' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  async getMerchant(@Param('id') id: string) {
    const result = await this.db.select().from(merchants).where(eq(merchants.id, id)).limit(1);
    return result[0];
  }

  @Put('merchants/:id')
  @HttpCode(HttpStatus.OK)
  @Roles('admin')
  @ApiOperation({ summary: 'Update merchant' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  async updateMerchant(@Param('id') id: string, @Body() body: any) {
    const dto = validateBody(UpdateMerchantSchema, body);
    const updates: any = {};
    if (dto.name !== undefined) updates.name = dto.name;
    if (dto.defaultCountryCode !== undefined) updates.defaultCountryCode = dto.defaultCountryCode;
    if (dto.defaultCurrency !== undefined) updates.defaultCurrency = dto.defaultCurrency;
    if (dto.distanceUnit !== undefined) updates.distanceUnit = dto.distanceUnit;
    if (dto.geographicBias !== undefined) updates.geographicBias = dto.geographicBias ?? '{}';
    if (dto.organizationId !== undefined) updates.organizationId = dto.organizationId;

    const [merchant] = await this.db.update(merchants).set(updates).where(eq(merchants.id, id)).returning();
    return merchant;
  }

  @Delete('merchants/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('admin')
  @ApiOperation({ summary: 'Delete merchant' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  async deleteMerchant(@Param('id') id: string) {
    await this.db.delete(merchants).where(eq(merchants.id, id));
  }

  @Get('merchants/:id/fulfillment-locations')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List fulfillment locations for a merchant' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  async listFulfillmentLocations(@Param('id') merchantId: string) {
    return this.db.select().from(fulfillmentLocations).where(eq(fulfillmentLocations.merchantId, merchantId)).limit(100);
  }

  @Post('merchants/:id/fulfillment-locations')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create fulfillment location for a merchant' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  async createFulfillmentLocation(@Param('id') merchantId: string, @Body() body: any) {
    const dto = validateBody(CreateFulfillmentLocationSchema, body);
    const [location] = await this.db.insert(fulfillmentLocations).values({
      merchantId,
      name: dto.name,
      formattedAddress: dto.formattedAddress,
      location: `POINT(${dto.location.longitude} ${dto.location.latitude})`,
      provider: dto.provider,
      providerReference: dto.providerReference,
      isDefault: dto.isDefault,
      status: dto.status,
    }).returning();
    return location;
  }

  @Get('merchants/:id/fulfillment-locations/:locationId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get fulfillment location' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  @ApiParam({ name: 'locationId', description: 'Fulfillment Location ID' })
  async getFulfillmentLocation(@Param('id') merchantId: string, @Param('locationId') locationId: string) {
    const result = await this.db.select().from(fulfillmentLocations).where(and(
      eq(fulfillmentLocations.merchantId, merchantId),
      eq(fulfillmentLocations.id, locationId),
    )).limit(1);
    return result[0];
  }

  @Put('merchants/:id/fulfillment-locations/:locationId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update fulfillment location' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  @ApiParam({ name: 'locationId', description: 'Fulfillment Location ID' })
  async updateFulfillmentLocation(@Param('id') merchantId: string, @Param('locationId') locationId: string, @Body() body: any) {
    const dto = validateBody(UpdateFulfillmentLocationSchema, body);
    const updates: any = {};
    if (dto.name !== undefined) updates.name = dto.name;
    if (dto.formattedAddress !== undefined) updates.formattedAddress = dto.formattedAddress;
    if (dto.location !== undefined) updates.location = `POINT(${dto.location.longitude} ${dto.location.latitude})`;
    if (dto.provider !== undefined) updates.provider = dto.provider;
    if (dto.providerReference !== undefined) updates.providerReference = dto.providerReference;
    if (dto.isDefault !== undefined) updates.isDefault = dto.isDefault;
    if (dto.status !== undefined) updates.status = dto.status;

    const [location] = await this.db.update(fulfillmentLocations).set(updates).where(and(
      eq(fulfillmentLocations.merchantId, merchantId),
      eq(fulfillmentLocations.id, locationId),
    )).returning();
    return location;
  }

  @Delete('merchants/:id/fulfillment-locations/:locationId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete fulfillment location' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  @ApiParam({ name: 'locationId', description: 'Fulfillment Location ID' })
  async deleteFulfillmentLocation(@Param('id') merchantId: string, @Param('locationId') locationId: string) {
    await this.db.delete(fulfillmentLocations).where(and(
      eq(fulfillmentLocations.merchantId, merchantId),
      eq(fulfillmentLocations.id, locationId),
    ));
  }

  @Get('merchants/:id/zones')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List zones for a merchant' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  async listZones(@Param('id') merchantId: string) {
    return this.db.select().from(deliveryZones).where(eq(deliveryZones.merchantId, merchantId)).orderBy(desc(deliveryZones.priority)).limit(100);
  }

  @Post('merchants/:id/zones')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create zone for a merchant' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
   async createZone(@Param('id') merchantId: string, @Body() body: any) {
    const dto = validateBody(CreateZoneSchema, body);
    const [zone] = await this.db.insert(deliveryZones).values({
      merchantId,
      name: dto.name,
      zoneType: dto.zoneType,
      status: dto.status,
      priority: dto.priority,
      area: dto.area,
      minDistanceMeters: dto.minDistanceMeters,
      maxDistanceMeters: dto.maxDistanceMeters,
      fulfillmentLocationId: dto.fulfillmentLocationId,
      notes: dto.notes,
    }).returning();
    await this.routeService.invalidateCache(merchantId);
    return zone;
  }

  @Get('merchants/:id/zones/:zoneId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get zone' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  @ApiParam({ name: 'zoneId', description: 'Zone ID' })
  async getZone(@Param('id') merchantId: string, @Param('zoneId') zoneId: string) {
    const result = await this.db.select().from(deliveryZones).where(and(
      eq(deliveryZones.merchantId, merchantId),
      eq(deliveryZones.id, zoneId),
    )).limit(1);
    return result[0];
  }

  @Put('merchants/:id/zones/:zoneId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update zone' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  @ApiParam({ name: 'zoneId', description: 'Zone ID' })
   async updateZone(@Param('id') merchantId: string, @Param('zoneId') zoneId: string, @Body() body: any) {
    const dto = validateBody(UpdateZoneSchema, body);
    const updates: any = {};
    if (dto.name !== undefined) updates.name = dto.name;
    if (dto.zoneType !== undefined) updates.zoneType = dto.zoneType;
    if (dto.status !== undefined) updates.status = dto.status;
    if (dto.priority !== undefined) updates.priority = dto.priority;
    if (dto.area !== undefined) updates.area = dto.area;
    if (dto.minDistanceMeters !== undefined) updates.minDistanceMeters = dto.minDistanceMeters;
    if (dto.maxDistanceMeters !== undefined) updates.maxDistanceMeters = dto.maxDistanceMeters;
    if (dto.fulfillmentLocationId !== undefined) updates.fulfillmentLocationId = dto.fulfillmentLocationId;
    if (dto.notes !== undefined) updates.notes = dto.notes;

    const [zone] = await this.db.update(deliveryZones).set(updates).where(and(
      eq(deliveryZones.merchantId, merchantId),
      eq(deliveryZones.id, zoneId),
    )).returning();
    await this.routeService.invalidateCache(merchantId);
    return zone;
  }

  @Delete('merchants/:id/zones/:zoneId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete zone' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  @ApiParam({ name: 'zoneId', description: 'Zone ID' })
   async deleteZone(@Param('id') merchantId: string, @Param('zoneId') zoneId: string) {
    await this.db.delete(deliveryZones).where(and(
      eq(deliveryZones.merchantId, merchantId),
      eq(deliveryZones.id, zoneId),
    ));
    await this.routeService.invalidateCache(merchantId);
  }

  @Get('merchants/:id/pricing')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List pricing rules for a merchant' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  async listPricingRules(@Param('id') merchantId: string) {
    return this.db.select().from(deliveryPricingRules).where(eq(deliveryPricingRules.merchantId, merchantId)).limit(100);
  }

  @Post('merchants/:id/pricing')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create pricing rule for a merchant' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
   async createPricingRule(@Param('id') merchantId: string, @Body() body: any) {
    const dto = validateBody(CreatePricingRuleSchema, body);
    const [rule] = await this.db.insert(deliveryPricingRules).values({
      merchantId,
      zoneId: dto.zoneId,
      pricingVersion: dto.pricingVersion,
      priority: dto.priority ?? 0,
      minDistanceMeters: dto.minDistanceMeters,
      maxDistanceMeters: dto.maxDistanceMeters,
      feeMinor: dto.feeMinor,
      currency: dto.currency,
      effectiveFrom: new Date(dto.effectiveFrom),
      effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : null,
    }).returning();
    await this.routeService.invalidateCache(merchantId);
    return rule;
  }

  @Get('merchants/:id/pricing/:ruleId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get pricing rule' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  @ApiParam({ name: 'ruleId', description: 'Pricing Rule ID' })
  async getPricingRule(@Param('id') merchantId: string, @Param('ruleId') ruleId: string) {
    const result = await this.db.select().from(deliveryPricingRules).where(and(
      eq(deliveryPricingRules.merchantId, merchantId),
      eq(deliveryPricingRules.id, ruleId),
    )).limit(1);
    return result[0];
  }

  @Put('merchants/:id/pricing/:ruleId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update pricing rule' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  @ApiParam({ name: 'ruleId', description: 'Pricing Rule ID' })
   async updatePricingRule(@Param('id') merchantId: string, @Param('ruleId') ruleId: string, @Body() body: any) {
    const dto = validateBody(UpdatePricingRuleSchema, body);
    const updates: any = {};
    if (dto.zoneId !== undefined) updates.zoneId = dto.zoneId;
    if (dto.pricingVersion !== undefined) updates.pricingVersion = dto.pricingVersion;
    if (dto.priority !== undefined) updates.priority = dto.priority;
    if (dto.minDistanceMeters !== undefined) updates.minDistanceMeters = dto.minDistanceMeters;
    if (dto.maxDistanceMeters !== undefined) updates.maxDistanceMeters = dto.maxDistanceMeters;
    if (dto.feeMinor !== undefined) updates.feeMinor = dto.feeMinor;
    if (dto.currency !== undefined) updates.currency = dto.currency;
    if (dto.effectiveFrom !== undefined) updates.effectiveFrom = new Date(dto.effectiveFrom);
    if (dto.effectiveTo !== undefined) updates.effectiveTo = dto.effectiveTo ? new Date(dto.effectiveTo) : null;

    const [rule] = await this.db.update(deliveryPricingRules).set(updates).where(and(
      eq(deliveryPricingRules.merchantId, merchantId),
      eq(deliveryPricingRules.id, ruleId),
    )).returning();
    await this.routeService.invalidateCache(merchantId);
    return rule;
  }

  @Delete('merchants/:id/pricing/:ruleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete pricing rule' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  @ApiParam({ name: 'ruleId', description: 'Pricing Rule ID' })
   async deletePricingRule(@Param('id') merchantId: string, @Param('ruleId') ruleId: string) {
    await this.db.delete(deliveryPricingRules).where(and(
      eq(deliveryPricingRules.merchantId, merchantId),
      eq(deliveryPricingRules.id, ruleId),
    ));
    await this.routeService.invalidateCache(merchantId);
  }

  @Get('quotes/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get quote audit chain' })
  @ApiParam({ name: 'id', description: 'Quote ID' })
  async getQuote(@Req() req: any, @Param('id') id: string) {
    const quotes = await this.db.select().from(deliveryQuotes).where(
      and(
        eq(deliveryQuotes.id, id),
        eq(deliveryQuotes.merchantId, req.merchantId),
      ),
    ).limit(1);
    if (quotes.length === 0) {
      return null;
    }
    const quote = quotes[0];
    const routes = await this.db.select().from(providerCallAudit).where(eq(providerCallAudit.requestId, id)).orderBy(desc(providerCallAudit.createdAt));
    return { quote, audit: routes };
  }

  @Get('delivery/test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Debug endpoint: search -> quote preview' })
  async deliveryTest(@Req() req: any) {
    const merchantId = req.merchantId;
    return {
      merchantId,
      message: 'Delivery test endpoint - implement full flow in production',
    };
  }

  @Get('usage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get provider usage and costs' })
  @ApiQuery({ name: 'provider', required: false, description: 'Filter by provider' })
  @ApiQuery({ name: 'day', required: false, description: 'Filter by day (YYYY-MM-DD)' })
  async getUsage(@Req() req: any, @Query('provider') provider?: string, @Query('day') day?: string) {
    const merchantId = req.merchantId;
    const conditions = [eq(providerUsageDaily.merchantId, merchantId)];
    if (provider) conditions.push(eq(providerUsageDaily.provider, provider));
    if (day) conditions.push(eq(providerUsageDaily.day, day as any));

    const where = and(...conditions);
    return this.db.select().from(providerUsageDaily).where(where).orderBy(desc(providerUsageDaily.day)).limit(100);
  }

  @Post('merchants/:id/credentials/rotate')
  @HttpCode(HttpStatus.CREATED)
  @Roles('admin')
  @ApiOperation({ summary: 'Rotate API credentials for a merchant' })
  @ApiParam({ name: 'id', description: 'Merchant ID' })
  async rotateCredentials(@Param('id') merchantId: string) {
    return this.credentialRotation.rotate({ merchantId });
  }
}
