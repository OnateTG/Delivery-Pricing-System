import { describe, it, expect } from 'vitest';
import { HealthController } from '../src/modules/health/health.controller';
import { ConfigService } from '@nestjs/config';

describe('HealthController', () => {
  const config = new ConfigService({});
  const ctrl = new HealthController(config);

  it('live() returns { status: "ok" }', () => {
    const result = ctrl.live();
    expect(result).toEqual({ status: 'ok' });
  });

  it('ready() returns { status: "ok", dependencies: ... }', async () => {
    const result = await ctrl.ready();
    expect(result.status).toBe('ok');
    expect(result.dependencies).toBeDefined();
  });
});
