import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import DOMPurify from 'dompurify';
import { TextEditor } from './TextEditor';
import './starbound-editor.scss';

interface StarBoundTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  title?: string;
  required?: boolean;
  hasError?: boolean;
}

const StarBoundTextEditor: React.FC<StarBoundTextEditorProps> = ({
  value,
  onChange,
  title,
  required,
  hasError,
}) => {
  const [isHtmlView, setIsHtmlView] = useState<boolean>(false);
  const [htmlContent, setHtmlContent] = useState<string>('');
  const [isClient, setIsClient] = useState<boolean>(false);
  const [isEditorReady, setIsEditorReady] = useState<boolean>(false);
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Check if we're on the client side
  useEffect(() => {
    setIsClient(true);
    setIsEditorReady(true);
  }, []);

  // Debounced onChange to prevent focus loss
  const debouncedOnChange = useCallback(
    (newValue: string) => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }

      debounceTimeoutRef.current = setTimeout(() => {
        onChange(newValue);
      }, 300); // 300ms debounce for HTML textarea
    },
    [onChange]
  );

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);

  // Safe HTML unescaping that works both client and server side
  const unescapeHtml = useCallback((escapedHtml: string) => {
    if (typeof window === 'undefined') {
      // Server-side fallback
      return escapedHtml
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#x27;/g, "'");
    }

    try {
      const txt = document.createElement('textarea');
      txt.innerHTML = escapedHtml;
      return txt.value;
    } catch (error) {
      console.warn('HTML unescaping failed:', error);
      return escapedHtml;
    }
  }, []);

  // Memoized sanitization
  const sanitizeHtml = useCallback((html: string) => {
    if (typeof window === 'undefined') {
      return html; // Skip sanitization on server
    }

    try {
      return DOMPurify.sanitize(html, {
        ALLOWED_TAGS: [
          'p',
          'br',
          'strong',
          'em',
          'u',
          's',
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
          'hr',
          'a',
          'img',
          'table',
          'colgroup',
          'col',
          'thead',
          'tbody',
          'tr',
          'td',
          'th',
          'div',
          'span',
          'pre',
          'code',
        ],
        ALLOWED_ATTR: [
          'href',
          'src',
          'alt',
          'title',
          'class',
          'id',
          'target',
          'rel',
          'style',
          'width',
          'height',
          'data-colwidth',
        ],
      });
    } catch (error) {
      console.warn('HTML sanitization failed:', error);
      return html;
    }
  }, []);

  // Initialize content when component mounts or value changes
  useEffect(() => {
    if (isClient && value !== undefined) {
      const unescapedValue = unescapeHtml(value || '');
      setHtmlContent(unescapedValue);
    }
  }, [value, isClient, unescapeHtml]);

  const handleToggleView = useCallback(() => {
    if (isHtmlView) {
      // Switching from HTML to Rich Text - sanitize the content
      const sanitizedContent = sanitizeHtml(htmlContent);
      if (sanitizedContent !== htmlContent) {
        setHtmlContent(sanitizedContent);
        // Call onChange immediately when switching views
        onChange(sanitizedContent);
      } else {
        // Make sure we save the current content when switching
        onChange(htmlContent);
      }
    } else {
      // Make sure we save the current content when switching to HTML view
      onChange(htmlContent);
    }
    setIsHtmlView(!isHtmlView);
  }, [isHtmlView, htmlContent, sanitizeHtml, onChange]);

  const handleHtmlChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = event.target.value;
      setHtmlContent(newValue);
      debouncedOnChange(newValue);
    },
    [debouncedOnChange]
  );

  const handleGetStyledTextHtml = useCallback(
    (html: string) => {
      const sanitizedHtml = sanitizeHtml(html);
      setHtmlContent(sanitizedHtml);
      debouncedOnChange(sanitizedHtml);
    },
    [sanitizeHtml, debouncedOnChange]
  );

  // Loading state for SSR
  if (!isClient || !isEditorReady) {
    return (
      <div className="starbound-editor">
        <div
          className="border border-gray-300 rounded p-4 bg-gray-50"
          style={{ height: '500px' }}
        >
          <div className="flex items-center justify-center h-full">
            <div className="text-gray-500">Loading editor...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="starbound-editor">
      <div className={`flex items-center justify-between ${title ? 'mb-6' : 'mb-4'}`}>
        {title ? (
          <h2 className="text-lg font-semibold tracking-tight text-slate-800 m-0">
            {title} {required && <span className="text-red-500">*</span>}
          </h2>
        ) : (
          <div />
        )}
        <button
          type="button"
          onClick={handleToggleView}
          className="text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 py-1.5 px-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-300 transition-colors flex items-center gap-2"
          disabled={!isEditorReady}
        >
          {isHtmlView ? (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
              Switch to Rich Text
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
              HTML View
            </>
          )}
        </button>
      </div>
      <div className={`overflow-hidden shadow-sm border rounded-xl transition-all duration-300 ${
        hasError ? 'border-red-300 ring-4 ring-red-500/10' : 'border-slate-200 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10'
      }`}>
        {isHtmlView ? (
          <div
            className="p-2 bg-white"
            style={{ height: '500px' }}
          >
            <textarea
              ref={textareaRef}
              className="w-full h-full resize-none border-none focus:outline-none font-mono text-sm"
              value={htmlContent}
              onChange={handleHtmlChange}
              placeholder="Enter HTML content..."
              spellCheck={false}
            />
          </div>
        ) : (
          <div>
            <TextEditor
              key={`editor-${isEditorReady}`}
              content={htmlContent}
              getHtml={handleGetStyledTextHtml}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default StarBoundTextEditor;
