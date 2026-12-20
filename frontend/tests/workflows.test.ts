import {
  buildZohoDelugeScript,
  extractApiError,
} from '@/services/apiWorkflows';
import adminMenuItems from '@/lists/adminMenuItems';

describe('Workflows & Integration Utilities', () => {
  test('buildZohoDelugeScript normalizes API base URL into webhook endpoint', () => {
    const script = buildZohoDelugeScript('https://api.logivis.com/api/', 'my_secret');
    expect(script).toContain('https://api.logivis.com/api/webhooks/zoho-inbound/');
    expect(script).toContain('headerMap.put("X-Webhook-Secret", "my_secret");');
    expect(script).toContain('invokeUrl');
  });

  test('extractApiError reads DRF detail and error messages', () => {
    expect(
      extractApiError({ response: { data: { detail: 'Workflow run not found.' } } }),
    ).toBe('Workflow run not found.');
    expect(
      extractApiError({ response: { data: { error: 'Zoho OAuth token expired.' } } }),
    ).toBe('Zoho OAuth token expired.');
  });

  test('adminMenuItems exposes Accounting, Workflows, and Integrations & Keys as separate sections', () => {
    const accountingItem = adminMenuItems.find((item) => item.href === '/admin/accounting');
    const workflowsItem = adminMenuItems.find((item) => item.href === '/admin/workflows');
    const integrationKeysItem = adminMenuItems.find((item) => item.href === '/admin/integrations');

    expect(accountingItem).toBeDefined();
    expect(accountingItem?.text).toBe('Accounting');
    expect(workflowsItem).toBeDefined();
    expect(workflowsItem?.text).toBe('Workflows');
    expect(integrationKeysItem).toBeDefined();
    expect(integrationKeysItem?.text).toBe('Integrations & Keys');
    expect(adminMenuItems.find((item) => item.href === '/admin/ai-config')).toBeUndefined();
  });
});
