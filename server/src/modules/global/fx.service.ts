export interface FxRatesResult {
  connected: boolean;
  base: 'INR';
  rates: Record<string, number>;
  source: string;
  fetchedAt: string | null;
  error?: string;
}

let cachedFx: { data: FxRatesResult; expiresAt: number } | null = null;

export async function getLiveFxRates(): Promise<FxRatesResult> {
  const now = Date.now();
  if (cachedFx && cachedFx.expiresAt > now) {
    return cachedFx.data;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const resp = await fetch(
      'https://api.frankfurter.app/latest?from=INR&to=USD,GBP,EUR,AED,SGD,CAD,AUD',
      { signal: controller.signal }
    );
    if (!resp.ok) {
      throw new Error(`FX API returned ${resp.status}`);
    }
    const json = (await resp.json()) as {
      base: string;
      date: string;
      rates: Record<string, number>;
    };

    const result: FxRatesResult = {
      connected: true,
      base: 'INR',
      rates: { INR: 1, ...json.rates },
      source: `Frankfurter / European Central Bank (${json.date})`,
      fetchedAt: new Date().toISOString(),
    };
    cachedFx = { data: result, expiresAt: now + 15 * 60 * 1000 };
    return result;
  } catch {
    return {
      connected: false,
      base: 'INR',
      rates: { INR: 1 },
      source: 'Frankfurter / European Central Bank',
      fetchedAt: null,
      error: 'Integration not connected — live exchange rates currently unavailable.',
    };
  } finally {
    clearTimeout(timer);
  }
}
