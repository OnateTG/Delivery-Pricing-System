import { Controller, Post, Body, UseGuards, UseInterceptors, HttpCode, HttpStatus, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { RouteService } from '../application/route.service';
import { validateBody } from '../../../infrastructure/validation/validation.middleware';
import { CalculateRouteSchema } from './dto/calculate-route.dto';
import { ApiKeyGuard } from '../../../infrastructure/security/auth.guard';
import { TenantGuard } from '../../../infrastructure/security/tenant.guard';
import { RolesGuard } from '../../../infrastructure/security/roles.guard';
import { IdempotencyInterceptor } from '../../../infrastructure/security/idempotency.interceptor';

@ApiTags('routes')
@Controller('v1/routes')
@UseGuards(ApiKeyGuard, TenantGuard, RolesGuard)
@UseInterceptors(IdempotencyInterceptor)
@ApiBearerAuth()
export class RoutesController {
  constructor(private readonly routeService: RouteService) {}

  @Post('calculate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Calculate a route between two points' })
  @ApiResponse({ status: 200, description: 'Route calculated successfully' })
  @ApiResponse({ status: 503, description: 'Routing provider unavailable' })
  async calculate(@Req() req: any, @Body() body: any) {
    const dto = validateBody(CalculateRouteSchema, body);
    const merchantId = req.merchantId;
    return this.routeService.calculateRoute(dto, merchantId);
  }
}
