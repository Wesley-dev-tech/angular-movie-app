/**
 * Box office in euro. OMDb gives US takings in dollars ("$203,227,580"); we convert them
 * at the latest ECB reference rate (Frankfurter API, free, no key) and round to thousands,
 * since a historic total at today's rate is an estimate anyway ("ca. € 186.327.000").
 *
 * The rate is fetched at most every 12 hours. Without a rate (offline, API down) the
 * dollar amount is returned unchanged, so the page never breaks over it.
 */
export interface RateSource {
  /** Euro per US dollar. */
  usdToEur(): Promise<number>;
}

const TWELVE_HOURS = 12 * 60 * 60 * 1000;

export class FrankfurterRates implements RateSource {
  private cached: { rate: number; at: number } | null = null;
  private readonly url: string;

  constructor(url = 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR') {
    this.url = url;
  }

  async usdToEur(): Promise<number> {
    if (this.cached && Date.now() - this.cached.at < TWELVE_HOURS) return this.cached.rate;
    const res = await fetch(this.url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`Frankfurter ${res.status}`);
    const rate = ((await res.json()) as { rates?: { EUR?: number } }).rates?.EUR;
    if (!rate || !Number.isFinite(rate)) throw new Error('Frankfurter: no EUR rate');
    this.cached = { rate, at: Date.now() };
    return rate;
  }
}

const euro = new Intl.NumberFormat('nl-BE', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

/** "$203,227,580" → "ca. € 186.327.000"; anything else (or no rate) as it comes. */
export async function boxOfficeInEuro(
  value: string | null,
  rates: RateSource | undefined,
): Promise<string | null> {
  const dollars = Number(/^\$([\d,]+)$/.exec(value?.trim() ?? '')?.[1]?.replaceAll(',', ''));
  if (!rates || !dollars) return value;
  try {
    const eur = Math.round((dollars * (await rates.usdToEur())) / 1000) * 1000;
    return `ca. ${euro.format(eur)}`;
  } catch (err) {
    console.warn(`Exchange rate unavailable, showing dollars: ${(err as Error).message}`);
    return value;
  }
}
