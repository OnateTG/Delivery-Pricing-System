import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { MetricsInterceptor } from './infrastructure/observability/metrics.interceptor';
import { MetricsService } from './infrastructure/observability/metrics.service';
import { HttpExceptionFilter } from './shared/errors/http-exception.filter';
import { RequestIdMiddleware } from './infrastructure/middleware/request-id.middleware';
import { RateLimitGuard } from './infrastructure/rate-limit/rate-limit.guard';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(new RequestIdMiddleware().use.bind(RequestIdMiddleware));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new MetricsInterceptor(app.get(MetricsService)));
  app.useGlobalGuards(app.get(RateLimitGuard));

  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
  });

  const config = new DocumentBuilder()
    .setTitle('geopricer — Delivery Infrastructure API')
    .setDescription('Provider-agnostic, ecommerce-agnostic delivery pricing engine')
    .setVersion('0.1.0')
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', name: 'Idempotency-Key', in: 'header' })
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
  console.log(`Swagger docs at: http://localhost:${port}/docs`);

  process.on('SIGTERM', async () => {
    console.log('SIGTERM received, shutting down gracefully');
    await app.close();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    console.log('SIGINT received, shutting down gracefully');
    await app.close();
    process.exit(0);
  });
}
void bootstrap();
