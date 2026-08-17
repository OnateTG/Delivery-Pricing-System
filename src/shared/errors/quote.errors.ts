import { AppError } from './app-error';

export class QuoteExpiredError extends AppError {
  constructor() {
    super('QUOTE_EXPIRED', 410, 'Your delivery quote has expired.');
  }
}

export class QuoteAlreadyRedeemedError extends AppError {
  constructor() {
    super('QUOTE_ALREADY_REDEEMED', 409, 'This quote has already been used.');
  }
}

export class QuoteSignatureInvalidError extends AppError {
  constructor() {
    super('QUOTE_SIGNATURE_INVALID', 400, 'Invalid quote signature.');
  }
}

export type QuoteErrorCode = Extract<
  AppError['code'],
  'QUOTE_EXPIRED' | 'QUOTE_ALREADY_REDEEMED' | 'QUOTE_SIGNATURE_INVALID'
>;