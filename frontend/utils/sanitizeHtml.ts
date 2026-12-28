import sanitizeHtmlLib from 'sanitize-html';

const RICH_HTML_OPTIONS: sanitizeHtmlLib.IOptions = {
  allowedTags: [
    'p',
    'br',
    'strong',
    'b',
    'em',
    'i',
    'u',
    's',
    'span',
    'div',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'ul',
    'ol',
    'li',
    'blockquote',
    'pre',
    'code',
    'a',
    'img',
    'table',
    'thead',
    'tbody',
    'tfoot',
    'tr',
    'th',
    'td',
    'hr',
    'sup',
    'sub',
  ],
  allowedAttributes: {
    a: ['href', 'name', 'target', 'rel', 'class'],
    img: ['src', 'alt', 'title', 'width', 'height', 'class'],
    '*': ['class'],
    th: ['colspan', 'rowspan', 'class'],
    td: ['colspan', 'rowspan', 'class'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: {
    img: ['http', 'https', 'data'],
  },
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  transformTags: {
    a: (tagName: string, attribs: Record<string, string>) => ({
      tagName,
      attribs: {
        ...attribs,
        rel: attribs.target === '_blank' ? 'noopener noreferrer' : attribs.rel || '',
      },
    }),
  },
};

const INLINE_HTML_OPTIONS: sanitizeHtmlLib.IOptions = {
  allowedTags: ['a', 'strong', 'b', 'em', 'i', 'span'],
  allowedAttributes: {
    a: ['href', 'target', 'rel', 'class'],
    span: ['class'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  transformTags: {
    a: (tagName: string, attribs: Record<string, string>) => ({
      tagName,
      attribs: {
        ...attribs,
        rel: attribs.target === '_blank' ? 'noopener noreferrer' : attribs.rel || '',
      },
    }),
  },
};

/**
 * Sanitize rich HTML content (product descriptions, help articles, CMS prose)
 * safely on both server (SSR) and client to prevent Stored XSS.
 */
export function sanitizeRichHtml(dirty?: string | null): string {
  if (!dirty) return '';
  return sanitizeHtmlLib(String(dirty), RICH_HTML_OPTIONS);
}

/**
 * Sanitize short inline announcement HTML (TopBar, banners) allowing only safe inline markup.
 */
export function sanitizeInlineHtml(dirty?: string | null): string {
  if (!dirty) return '';
  return sanitizeHtmlLib(String(dirty), INLINE_HTML_OPTIONS);
}
