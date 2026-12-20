import { parseSentryDsn } from '@/utils/sentry';
import { submitGatewayFormPost } from '@/services/apiIntegrations';

describe('New integration utilities', () => {
  it('parses valid Sentry DSN into envelope endpoint', () => {
    const parsed = parseSentryDsn('https://abc123@o4501.ingest.us.sentry.io/98765');
    expect(parsed).not.toBeNull();
    expect(parsed?.endpoint).toBe(
      'https://o4501.ingest.us.sentry.io/api/98765/envelope/?sentry_key=abc123&sentry_version=7',
    );
    expect(parseSentryDsn('invalid-dsn')).toBeNull();
    expect(parseSentryDsn('')).toBeNull();
  });

  it('builds and submits a signed POST form for PayHere/Koko/Mintpay checkout', () => {
    const submitMock = jest.fn();
    const origCreate = document.createElement.bind(document);
    const createSpy = jest.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreate(tagName);
      if (tagName.toLowerCase() === 'form') {
        (el as HTMLFormElement).submit = submitMock;
      }
      return el;
    });

    submitGatewayFormPost('https://sandbox.payhere.lk/pay/checkout', {
      merchant_id: '1220001',
      order_id: '42',
      amount: '15000.00',
    });

    expect(submitMock).toHaveBeenCalledTimes(1);
    const form = document.querySelector('form[action="https://sandbox.payhere.lk/pay/checkout"]');
    expect(form).not.toBeNull();
    expect(form?.querySelector('input[name="merchant_id"]')?.getAttribute('value')).toBe('1220001');
    createSpy.mockRestore();
  });
});
