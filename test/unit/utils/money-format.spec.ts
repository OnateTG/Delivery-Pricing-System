import { formatMoney } from '../../../src/shared/utils/money-format';
import type { Money } from '../../../src/shared/types/money';

describe('money-format', () => {
  it('should format USD with 2 decimal places by default', () => {
    const money: Money = { amountMinor: 2000n, currency: 'USD' };
    expect(formatMoney(money)).toBe('USD 20.00');
  });

  it('should format JPY with 0 decimal places', () => {
    const money: Money = { amountMinor: 2000n, currency: 'JPY' };
    expect(formatMoney(money, 1)).toBe('JPY 2000.00');
  });

  it('should handle zero amount', () => {
    const money: Money = { amountMinor: 0n, currency: 'USD' };
    expect(formatMoney(money)).toBe('USD 0.00');
  });
});