export type ServiceCategory = 'petrol' | 'diesel' | 'breakdown' | 'tyre' | 'battery' | 'towing';

export interface AuthoritativeQuote {
  service: ServiceCategory;
  litres: number | null;
  baseInr: number;
  serviceFeeInr: number;
  taxInr: number;
  totalInr: number;
  totalPaise: number;
  priceSource: 'simulated_estimate';
  calculatedAt: string;
  expiresAt: string;
}

const SIMULATED_UNIT_RATES_INR: Record<ServiceCategory, number> = {
  petrol: 105,
  diesel: 94,
  tyre: 299,
  battery: 349,
  breakdown: 399,
  towing: 799,
};

const SIMULATED_SERVICE_FEES_INR: Record<ServiceCategory, number> = {
  petrol: 49,
  diesel: 49,
  tyre: 49,
  battery: 49,
  breakdown: 99,
  towing: 99,
};

export function calculateSimulatedQuote(
  service: ServiceCategory,
  litres: number | null = null,
  ttlMinutes = 10
): AuthoritativeQuote {
  const unit = SIMULATED_UNIT_RATES_INR[service];
  const baseInr =
    service === 'petrol' || service === 'diesel'
      ? Math.round(unit * (litres ?? 5) * 100) / 100
      : unit;
  const serviceFeeInr = SIMULATED_SERVICE_FEES_INR[service];
  const taxInr = Math.round(serviceFeeInr * 0.05 * 100) / 100;
  const totalInr = Math.round((baseInr + serviceFeeInr + taxInr) * 100) / 100;
  const totalPaise = Math.round(totalInr * 100);
  const now = Date.now();
  return {
    service,
    litres,
    baseInr,
    serviceFeeInr,
    taxInr,
    totalInr,
    totalPaise,
    priceSource: 'simulated_estimate',
    calculatedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMinutes * 60_000).toISOString(),
  };
}

export function isQuoteExpired(quote: AuthoritativeQuote | null | undefined): boolean {
  if (!quote) return true;
  return Date.parse(quote.expiresAt) <= Date.now();
}
