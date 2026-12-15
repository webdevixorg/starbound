import {
  FREE_SHIPPING_THRESHOLD_LKR,
  calculateShippingStrategy,
  getQuantityForFreeShipping,
  inferZoneFromCity,
} from '@/utils/shipping';

describe('Logivis Shipping Strategy & Free Shipping (> Rs. 5,000)', () => {
  it('charges zone base rate for standard courier at or below Rs. 5,000', () => {
    const central = calculateShippingStrategy(1200, 'central-province', 'standard');
    expect(central.qualifiesForFreeStandardShipping).toBe(false);
    expect(central.shippingCostLkr).toBe(250);
    expect(central.amountRemainingForFreeShippingLkr).toBe(3800);
    expect(central.estimatedTotalLkr).toBe(1450);

    const exact5000 = calculateShippingStrategy(FREE_SHIPPING_THRESHOLD_LKR, 'western-metro', 'standard');
    expect(exact5000.qualifiesForFreeStandardShipping).toBe(false);
    expect(exact5000.shippingCostLkr).toBe(350);
    expect(exact5000.amountRemainingForFreeShippingLkr).toBe(1);
  });

  it('unlocks FREE standard and COD shipping when subtotal is more than Rs. 5,000', () => {
    const standardFree = calculateShippingStrategy(5001, 'island-wide', 'standard');
    expect(standardFree.qualifiesForFreeStandardShipping).toBe(true);
    expect(standardFree.isFreeShipping).toBe(true);
    expect(standardFree.shippingCostLkr).toBe(0);
    expect(standardFree.amountRemainingForFreeShippingLkr).toBe(0);
    expect(standardFree.estimatedTotalLkr).toBe(5001);

    const codFree = calculateShippingStrategy(6500, 'western-metro', 'cod');
    expect(codFree.isFreeShipping).toBe(true);
    expect(codFree.shippingCostLkr).toBe(0);
  });

  it('applies discounted priority express surcharge when subtotal > Rs. 5,000', () => {
    const expressUnder = calculateShippingStrategy(3000, 'western-metro', 'express');
    expect(expressUnder.shippingCostLkr).toBe(700); // 350 + 350

    const expressOver = calculateShippingStrategy(5500, 'western-metro', 'express');
    expect(expressOver.shippingCostLkr).toBe(350);
  });

  it('calculates minimum quantity needed to exceed Rs. 5,000', () => {
    expect(getQuantityForFreeShipping(1200, 0)).toBe(5); // 5 * 1200 = 6000 > 5000
    expect(getQuantityForFreeShipping(1200, 4000)).toBe(1); // 4000 + 1200 = 5200 > 5000
  });

  it('infers Sri Lankan courier zones from city names', () => {
    expect(inferZoneFromCity('Peradeniya')).toBe('central-province');
    expect(inferZoneFromCity('Colombo 07')).toBe('western-metro');
    expect(inferZoneFromCity('Galle')).toBe('island-wide');
  });
});
