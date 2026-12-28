declare module 'sanitize-html' {
  interface Tag {
    tagName: string;
    attribs: Record<string, string>;
  }

  type Transformer = (tagName: string, attribs: Record<string, string>) => Tag;

  interface IOptions {
    allowedTags?: string[] | false;
    allowedAttributes?: Record<string, string[]> | false;
    allowedSchemes?: string[];
    allowedSchemesByTag?: Record<string, string[]>;
    allowProtocolRelative?: boolean;
    disallowedTagsMode?: 'discard' | 'escape' | 'recursiveEscape';
    transformTags?: Record<string, string | Transformer>;
  }

  function sanitizeHtml(dirty: string, options?: IOptions): string;
  namespace sanitizeHtml {
    export type { IOptions, Tag, Transformer };
  }
  export = sanitizeHtml;
}
