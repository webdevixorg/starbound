import {
  buildSampleCodCsv,
  buildTrialBalanceCsv,
  buildZohoDelugeScript,
  extractApiError,
  formatLkr,
  validateBalancedJournalLines,
} from '@/services/apiAccounting';

describe('Accounting & Workflow Automation Utilities', () => {
  test('validateBalancedJournalLines accepts balanced double-entry lines', () => {
    const res = validateBalancedJournalLines([
      { account_code: '1020', debit: '12500.50', credit: '' },
      { account_code: '4000', debit: '', credit: '12500.50' },
    ]);
    expect(res.isBalanced).toBe(true);
    expect(res.totalDebit).toBe(12500.5);
    expect(res.totalCredit).toBe(12500.5);
    expect(res.difference).toBe(0);
    expect(res.error).toBeNull();
  });

  test('validateBalancedJournalLines rejects unbalanced lines', () => {
    const res = validateBalancedJournalLines([
      { account_code: '1010', debit: '10000', credit: '' },
      { account_code: '4000', debit: '', credit: '9500' },
    ]);
    expect(res.isBalanced).toBe(false);
    expect(res.difference).toBe(500);
    expect(res.error).toContain('Unbalanced entry');
  });

  test('validateBalancedJournalLines rejects line with both debit and credit', () => {
    const res = validateBalancedJournalLines([
      { account_code: '1010', debit: '500', credit: '500' },
      { account_code: '4000', debit: '', credit: '500' },
    ]);
    expect(res.isBalanced).toBe(false);
    expect(res.error).toContain('both a debit and a credit');
  });

  test('buildTrialBalanceCsv formats LKAS rows and totals cleanly', () => {
    const csv = buildTrialBalanceCsv(
      [
        {
          account_id: '1',
          code: '1010',
          name: 'Operating Bank',
          account_type: 'ASSET',
          debit: '15000.00',
          credit: '0.00',
          net_balance: '15000.00',
        },
        {
          account_id: '2',
          code: '4000',
          name: 'Sales Revenue',
          account_type: 'REVENUE',
          debit: '0.00',
          credit: '15000.00',
          net_balance: '15000.00',
        },
      ],
      '15000.00',
      '15000.00',
    );
    expect(csv).toContain('Code,Account Name,Type,Debit (LKR),Credit (LKR),Net Balance (LKR)');
    expect(csv).toContain('"1010","Operating Bank","ASSET",15000.00,0.00,15000.00');
    expect(csv).toContain('"TOTAL","",15000.00,15000.00');
  });

  test('buildZohoDelugeScript normalizes API base URL into webhook endpoint', () => {
    const script = buildZohoDelugeScript('https://api.logivis.com/api/', 'my_secret');
    expect(script).toContain('https://api.logivis.com/api/webhooks/zoho-inbound/');
    expect(script).toContain('headerMap.put("X-Webhook-Secret", "my_secret");');
    expect(script).toContain('invokeUrl');
  });

  test('buildSampleCodCsv contains required COD reconciliation headers', () => {
    const sample = buildSampleCodCsv();
    expect(sample.split('\n')[0]).toBe('tracking_id,cod_collected,courier_fee');
  });

  test('formatLkr formats Sri Lankan Rupee amounts properly', () => {
    expect(formatLkr('12500.5')).toBe('Rs. 12,500.50');
    expect(formatLkr(null)).toBe('Rs. 0.00');
  });

  test('extractApiError reads DRF detail and field validation messages', () => {
    expect(
      extractApiError({ response: { data: { detail: 'Posted journal entries are immutable.' } } }),
    ).toBe('Posted journal entries are immutable.');
    expect(
      extractApiError({ response: { data: { reference: ['This field must be unique.'] } } }),
    ).toBe('reference: This field must be unique.');
  });
});
