import type { Money } from '../types/money';

export function formatMoney(money: Money, minorUnitDivisor = 100, _locale?: string): string {
  const majorUnits = (Number(money.amountMinor) / minorUnitDivisor).toFixed(2);
  return `${money.currency} ${majorUnits}`;
}