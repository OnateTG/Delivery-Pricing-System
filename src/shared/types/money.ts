import type { ISOCurrency } from './iso-codes';

export type Money = {
  amountMinor: bigint;
  currency: ISOCurrency;
};