import { marked, type Token, type Tokens } from 'marked';

export type TocHeading = { id: string; text: string; depth: 2 | 3 };

export type ParsedArticle = {
  tokens: Token[];
  headings: TocHeading[];
  readingMinutes: number;
};

const WORDS_PER_MINUTE = 225;

export function wordCount(markdown: string): number {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~\[\]()!|-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function readingMinutes(markdown: string): number {
  return Math.max(1, Math.round(wordCount(markdown) / WORDS_PER_MINUTE));
}

/** Plain text of inline tokens, for heading IDs, alt text and the TOC. */
export function inlineText(tokens: Token[] | undefined): string {
  if (!tokens) return '';
  return tokens
    .map((token) => {
      const withChildren = token as Tokens.Generic;
      if (Array.isArray(withChildren.tokens)) return inlineText(withChildren.tokens as Token[]);
      if (token.type === 'image') return (token as Tokens.Image).text;
      if (token.type === 'br') return ' ';
      if (token.type === 'html') return '';
      return 'text' in token && typeof token.text === 'string' ? token.text : '';
    })
    .join('');
}

export function createSlugger() {
  const seen = new Map<string, number>();
  return (text: string): string => {
    const base =
      text
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/&[a-z]+;/g, '')
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-') || 'section';
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };
}

export function lexMarkdown(markdown: string): Token[] {
  return marked.lexer(markdown, { gfm: true, breaks: true });
}

/**
 * Body h1s render as h2 because the article title is the page's only h1.
 * IDs are assigned here, in document order, so the TOC and the rendered
 * headings always agree.
 */
export function headingLevel(depth: number): 2 | 3 | 4 | 5 | 6 {
  return Math.min(6, Math.max(2, depth)) as 2 | 3 | 4 | 5 | 6;
}

export function parseArticle(markdown: string): ParsedArticle {
  const tokens = lexMarkdown(markdown);
  const slug = createSlugger();
  const headings: TocHeading[] = [];

  for (const token of tokens) {
    if (token.type !== 'heading') continue;
    const heading = token as Tokens.Heading & { anchorId?: string };
    const text = inlineText(heading.tokens).trim();
    heading.anchorId = slug(text);
    const level = headingLevel(heading.depth);
    if (level === 2 || level === 3) headings.push({ id: heading.anchorId, text, depth: level });
  }

  return { tokens, headings, readingMinutes: readingMinutes(markdown) };
}

/** Allow only http(s), mailto, in-page anchors and same-site paths. */
export function safeHref(href: string | null | undefined): string | null {
  if (!href) return null;
  const value = href.trim();
  if (value.startsWith('#') || (value.startsWith('/') && !value.startsWith('//'))) return value;
  try {
    const url = new URL(value);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Allow http(s), same-site paths and inline raster images. */
export function safeImageSrc(src: string | null | undefined): string | null {
  if (!src) return null;
  const value = src.trim();
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,/i.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function formatPublishDate(date: Date): string {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function authorName(user: { name: string | null; email: string } | null): string {
  if (!user) return 'HookedIn';
  return user.name || user.email.split('@')[0];
}
