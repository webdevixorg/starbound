import adminMenuItems from '@/lists/adminMenuItems';
import {
  formatBytes,
  formatMailListTime,
  parseMailDate,
  plainTextToEmailHtml,
} from '@/services/apiMail';

describe('Admin Mail helpers & navigation', () => {
  it('registers /admin/mail in admin sidebar menu for admin and staff', () => {
    const mailItem = adminMenuItems.find((item) => item.href === '/admin/mail');
    expect(mailItem).toBeDefined();
    expect(mailItem?.text).toBe('Mail');
    expect(mailItem?.type).toEqual(expect.arrayContaining(['admin', 'staff']));
  });

  it('escapes HTML and wraps paragraphs cleanly in plainTextToEmailHtml', () => {
    const html = plainTextToEmailHtml('Hello <Admin> & Team,\nLine 2\n\nSecond para');
    expect(html).toContain('&lt;Admin&gt; &amp; Team,<br/>Line 2');
    expect(html).toContain('Second para');
    expect(html).not.toContain('<Admin>');
  });

  it('parses Zoho epoch millisecond strings cleanly', () => {
    const parsed = parseMailDate('1766230000000');
    expect(parsed).toBeInstanceOf(Date);
    expect(formatMailListTime('1766230000000')).not.toBe('');
    expect(parseMailDate('')).toBeNull();
  });

  it('formats attachment file sizes cleanly', () => {
    expect(formatBytes(0)).toBe('');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB');
  });
});
