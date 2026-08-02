import React from 'react';
import DOMPurify from 'dompurify';

interface HtmlContentProps {
  htmlContent: string;
  maxLength?: number;
  showReadMore?: boolean;
  readMoreText?: string;
  readLessText?: string;
  className?: string;
}

const HtmlContent: React.FC<HtmlContentProps> = ({
  htmlContent,
  maxLength,
  showReadMore = false,
  readMoreText = 'Read more',
  readLessText = 'Read less',
  className = '',
}) => {
  const [isExpanded, setIsExpanded] = React.useState(false);

  if (!htmlContent) {
    return null;
  }

  const wrapperClasses = [
    'prose prose-slate prose-lg max-w-none overflow-x-auto',
    'prose-headings:font-bold prose-headings:tracking-tight prose-headings:text-gray-900',
    'prose-p:leading-8 prose-p:text-gray-700',
    'prose-a:text-blue-600 prose-a:no-underline hover:prose-a:text-blue-700 hover:prose-a:underline',
    'prose-strong:text-gray-900 prose-em:text-gray-800',
    'prose-blockquote:border-l-4 prose-blockquote:border-blue-500 prose-blockquote:bg-blue-50 prose-blockquote:px-5 prose-blockquote:py-3 prose-blockquote:rounded-r-xl',
    'prose-ul:my-6 prose-ol:my-6 prose-li:my-1',
    'prose-img:rounded-2xl prose-img:shadow-md prose-img:my-8 prose-img:border prose-img:border-gray-200',
    'prose-code:rounded-md prose-code:bg-gray-100 prose-code:px-1.5 prose-code:py-0.5 prose-code:font-mono prose-code:text-[0.92em]',
    'prose-pre:rounded-2xl prose-pre:bg-gray-950 prose-pre:text-gray-100 prose-pre:p-5 prose-pre:shadow-lg prose-pre:overflow-x-auto',
    'prose-table:min-w-full prose-table:w-max prose-table:border-collapse prose-th:border prose-th:border-gray-200 prose-th:bg-gray-50 prose-th:px-4 prose-th:py-3 prose-td:border prose-td:border-gray-200 prose-td:px-4 prose-td:py-3',
    'prose-hr:border-gray-200 prose-hr:my-10',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  // Strip HTML tags for length calculation
  const stripHtml = (html: string): string => {
    const div = document.createElement('div');
    div.innerHTML = html;
    return div.textContent || div.innerText || '';
  };

  const decodeHtmlEntities = (html: string): string => {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = html;
    return textarea.value;
  };

  const decodeHtmlEntitiesDeep = (html: string, maxPasses: number = 3) => {
    let current = html;

    for (let i = 0; i < maxPasses; i++) {
      const decoded = decodeHtmlEntities(current);
      if (decoded === current) {
        break;
      }
      current = decoded;
    }

    return current;
  };

  const plainText = stripHtml(htmlContent);
  const shouldTruncate = maxLength && plainText.length > maxLength;

  // Create excerpt
  const createExcerpt = (html: string, length: number): string => {
    const plainText = stripHtml(html);
    if (plainText.length <= length) return html;

    // Find a good breaking point (end of sentence, word, etc.)
    const truncated = plainText.substring(0, length);
    const lastSpace = truncated.lastIndexOf(' ');
    const lastPeriod = truncated.lastIndexOf('.');
    const lastExclamation = truncated.lastIndexOf('!');
    const lastQuestion = truncated.lastIndexOf('?');

    // Use the last sentence ending if it's close enough, otherwise use last space
    const breakPoints = [lastPeriod, lastExclamation, lastQuestion];
    const bestBreakPoint = Math.max(...breakPoints);

    let cutPoint: number;
    if (bestBreakPoint > length * 0.7) {
      cutPoint = bestBreakPoint + 1;
    } else if (lastSpace > length * 0.7) {
      cutPoint = lastSpace;
    } else {
      cutPoint = length;
    }

    const excerptText = plainText.substring(0, cutPoint).trim();

    // Convert back to HTML while preserving structure
    // This is a simple approach - for complex HTML, you might need a more sophisticated solution
    if (html.includes('<')) {
      // If original has HTML tags, try to preserve simple formatting
      const words = excerptText.split(' ');
      const originalWords = stripHtml(html).split(' ');

      if (words.length < originalWords.length) {
        // Create a simple HTML excerpt
        return `<span>${excerptText}...</span>`;
      }
    }

    return excerptText + '...';
  };

  let displayContent = htmlContent;

  if (shouldTruncate && !isExpanded) {
    displayContent = createExcerpt(htmlContent, maxLength!);
  }

  // Some entries are stored with escaped entities (e.g. &lt;h2&gt;),
  // which would otherwise render as visible tags instead of rich content.
  const normalizedContent = decodeHtmlEntitiesDeep(displayContent);

  // Sanitize the HTML content
  const sanitizedContent = DOMPurify.sanitize(normalizedContent, {
    USE_PROFILES: { html: true },
    ALLOWED_TAGS: [
      'p',
      'br',
      'strong',
      'b',
      'em',
      'i',
      'u',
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
      'a',
      'img',
      'figure',
      'figcaption',
      'table',
      'colgroup',
      'col',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'pre',
      'code',
      'hr',
    ],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'class', 'src', 'alt', 'title', 'width', 'height', 'loading', 'decoding', 'colspan', 'rowspan', 'data-colwidth'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object'],
    FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick'],
  });

  const toggleExpanded = () => {
    setIsExpanded(!isExpanded);
  };

  return (
    <div className={wrapperClasses}>
      <div
        dangerouslySetInnerHTML={{ __html: sanitizedContent }}
        className="blog-article-content"
      />
      {shouldTruncate && showReadMore && (
        <button
          onClick={toggleExpanded}
          className="text-blue-600 hover:text-blue-800 text-sm font-medium mt-1 underline"
        >
          {isExpanded ? readLessText : readMoreText}
        </button>
      )}
    </div>
  );
};

export default HtmlContent;
