import {
  generateBrandedInvoiceHTML,
  openBrandedInvoicePrintWindow,
  type PrintableOrder,
} from '@/utils/printInvoice';

const sampleOrder: PrintableOrder = {
  id: 42,
  created_at: '2026-12-20T10:30:00Z',
  selected_payment_method: 'payhere',
  fulfillment: 'processing',
  tracking_number: 'TRK-LK-88991',
  coupon_code: 'COMBO10',
  subtotal: 20000,
  discount_amount: 2000,
  discount_label: '10% Smart Bundle (COMBO10)',
  total: 18000,
  notes: 'Call before delivery at gate.',
  order_data: [
    { id: 1, name: 'Toyota Genuine Oil Filter', sku: 'TOY-OF-90915', price: 4500, quantity: 2 },
    { id: 2, name: 'Liqui Moly 0W-20 Engine Oil 4L', sku: 'LM-0W20-4L', price: 11000, quantity: 1 },
  ],
  billing_data: {
    firstName: 'Neranjan',
    lastName: 'Dissanayake',
    companyName: 'Logivis Garage',
    email: 'neranjansb@gmail.com',
    phone: '0712992752',
    address1: 'No 20, Nagasthenna Road',
    city: 'Kandy',
    state: 'Central',
    postalCode: '20000',
    country: 'Sri Lanka',
  },
  ship_to_different_address: false,
};

describe('Branded Order Invoice Print Builder', () => {
  test('includes Logivis logo, company branding, invoice number, and LKR base currency totals', () => {
    const html = generateBrandedInvoiceHTML(sampleOrder, {
      companyName: 'Logivis Automotive',
      logoUrl: '/logo.png',
      origin: 'https://www.logivis.com',
    });

    expect(html).toContain('https://www.logivis.com/logo.png');
    expect(html).toContain('Logivis Automotive');
    expect(html).toContain('INV-LGV-00042');
    expect(html).toContain('LGV-00042');
    expect(html).toContain('PayHere Online Payment');
    expect(html).toContain('TRK-LK-88991');
    expect(html).toContain('Rs. 20,000.00');
    expect(html).toContain('-Rs. 2,000.00');
    expect(html).toContain('Rs. 18,000.00');
    expect(html).toContain('10% Smart Bundle (COMBO10)');
    expect(html).toContain('Call before delivery at gate.');
    expect(html).toContain('@media print');
    expect(html).toContain('print-color-adjust: exact');
    expect(html).not.toContain('$4500');
  });

  test('escapes unsafe HTML characters in customer names and item titles', () => {
    const xssOrder: PrintableOrder = {
      ...sampleOrder,
      billing_data: {
        ...sampleOrder.billing_data,
        firstName: '<script>alert(1)</script>',
        lastName: 'A & B',
      },
      order_data: [{ id: 9, name: 'Brake Pad <OEM> & Clip', price: 5000, quantity: 1 }],
    };

    const html = generateBrandedInvoiceHTML(xssOrder);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Brake Pad &lt;OEM&gt; &amp; Clip');
  });

  test('uses separate shipping address when ship_to_different_address is true', () => {
    const splitOrder: PrintableOrder = {
      ...sampleOrder,
      ship_to_different_address: true,
      shipping_data: {
        firstName: 'Kasun',
        lastName: 'Perera',
        address1: '55 Galle Road',
        city: 'Colombo 03',
        state: 'Western',
        zipCode: '00300',
        country: 'Sri Lanka',
      },
    };

    const html = generateBrandedInvoiceHTML(splitOrder);
    expect(html).toContain('Kasun Perera');
    expect(html).toContain('55 Galle Road');
    expect(html).toContain('Colombo 03, Western 00300');
  });

  test('openBrandedInvoicePrintWindow writes branded HTML into popup without double-printing', () => {
    const write = jest.fn();
    const open = jest.fn();
    const close = jest.fn();
    const focus = jest.fn();
    const print = jest.fn();

    const windowOpenSpy = jest
      .spyOn(window, 'open')
      .mockReturnValue({
        document: { open, write, close },
        focus,
        print,
      } as unknown as Window);

    const opened = openBrandedInvoicePrintWindow(sampleOrder, {
      logoUrl: '/logo.png',
    });

    expect(opened).toBe(true);
    expect(write).toHaveBeenCalledTimes(1);
    expect(write.mock.calls[0][0]).toContain('/logo.png');
    expect(close).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenCalledTimes(1);
    // Print is triggered once by the window load handler after images load, not synchronously twice
    expect(print).not.toHaveBeenCalled();

    windowOpenSpy.mockRestore();
  });
});
