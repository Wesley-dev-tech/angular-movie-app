import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { boxOfficeInEuro, type RateSource } from '../src/currency.ts';

const fixed = (rate: number): RateSource => ({ usdToEur: async () => rate });
const nbsp = (s: string | null) => s?.replace(/\s/g, ' ');

describe('box office in euro', () => {
  test('converts dollars and rounds to thousands', async () => {
    assert.equal(nbsp(await boxOfficeInEuro('$203,227,580', fixed(0.91684))), 'ca. € 186.327.000');
  });

  test('keeps the dollars without a rate or when the rate fails', async () => {
    assert.equal(await boxOfficeInEuro('$1,000', undefined), '$1,000');
    const broken: RateSource = { usdToEur: async () => Promise.reject(new Error('offline')) };
    assert.equal(await boxOfficeInEuro('$1,000', broken), '$1,000');
  });

  test('leaves other values alone', async () => {
    assert.equal(await boxOfficeInEuro(null, fixed(0.9)), null);
    assert.equal(await boxOfficeInEuro('N/A', fixed(0.9)), 'N/A');
  });
});
