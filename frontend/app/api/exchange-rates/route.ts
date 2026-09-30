import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const baseCurrency = searchParams.get('base') || 'USD';
  const lowerBase = baseCurrency.trim().toLowerCase();

  try {
    // 1. Try primary jsdelivr CDN
    const primaryRes = await fetch(`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${lowerBase}.json`, {
      next: { revalidate: 3600 } // Cache for 1 hour
    });
    
    if (primaryRes.ok) {
      const data = await primaryRes.json();
      if (data && data[lowerBase]) {
        const uppercaseRates: Record<string, number> = {};
        for (const [key, value] of Object.entries(data[lowerBase])) {
          uppercaseRates[key.trim().toUpperCase()] = value as number;
        }
        return NextResponse.json({ success: true, rates: uppercaseRates });
      }
    }

    // 2. Fallback to open.er-api.com
    console.warn(`[ExchangeRates API] Primary API failed. Falling back to open.er-api.com for ${baseCurrency}`);
    const fallbackRes = await fetch(`https://open.er-api.com/v6/latest/${baseCurrency.trim().toUpperCase()}`, {
      next: { revalidate: 3600 }
    });
    
    if (fallbackRes.ok) {
      const data = await fallbackRes.json();
      if (data && data.rates) {
        return NextResponse.json({ success: true, rates: data.rates });
      }
    }

    throw new Error('Both exchange rate APIs failed');
  } catch (error: any) {
    console.error(`[ExchangeRates API] Error fetching rates: ${error.message}`);
    // Return empty dictionary on failure, frontend will default to 1:1
    return NextResponse.json({ success: false, rates: {} }, { status: 200 });
  }
}
