import type { Money } from '../../../src/shared/types/money';

describe('Money', () => {
  it('should be a valid Money shape', () => {
    const money: Money = {
      amountMinor: 2000n,
      currency: 'USD',
    };
    expect(money.amountMinor).toBe(2000n);
    expect(money.currency).toBe('USD');
  });
});