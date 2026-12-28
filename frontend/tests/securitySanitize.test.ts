import { sanitizeInlineHtml, sanitizeRichHtml } from '@/utils/sanitizeHtml';

describe('Frontend HTML XSS Sanitization', () => {
  test('sanitizeRichHtml strips script tags, inline event handlers, iframes, and javascript: hrefs', () => {
    const dirty =
      '<h3>OEM Filter</h3><p>Fits Toyota.</p><script>alert(1)</script><img src="https://logivis.com/img.webp" onerror="alert(2)" /><a href="javascript:alert(3)">Click</a><iframe src="https://evil.example"></iframe>';
    const clean = sanitizeRichHtml(dirty);

    expect(clean).toContain('<h3>OEM Filter</h3>');
    expect(clean).toContain('<p>Fits Toyota.</p>');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('<iframe');
  });

  test('sanitizeRichHtml preserves safe links with noopener noreferrer on _blank', () => {
    const dirty = '<a href="https://www.logivis.com/shop" target="_blank">Browse Parts</a>';
    const clean = sanitizeRichHtml(dirty);
    expect(clean).toContain('href="https://www.logivis.com/shop"');
    expect(clean).toContain('rel="noopener noreferrer"');
  });

  test('sanitizeInlineHtml preserves TopBar announcement links while stripping dangerous tags', () => {
    const announcement =
      '100% Genuine Parts • <a href="/shop" class="underline">Free Delivery</a><img src=x onerror=alert(1)>';
    const clean = sanitizeInlineHtml(announcement);

    expect(clean).toContain('<a href="/shop" class="underline">Free Delivery</a>');
    expect(clean).not.toContain('<img');
    expect(clean).not.toContain('onerror');
  });
});
