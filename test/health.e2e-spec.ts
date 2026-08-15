import { describe, it, expect } from 'vitest';
import { HealthController } from '../src/modules/health/health.controller';

describe('HealthController', () => {
  const ctrl = new HealthController();

  it('health() returns { status: "ok" }', () => {
    const result = ctrl.health();
    expect(result).toEqual({ status: 'ok' });
  });
});