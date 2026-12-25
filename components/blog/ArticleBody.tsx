import type { ReactNode } from 'react';
import Image from 'next/image';
import { Link2, Info, Lightbulb, AlertTriangle, OctagonAlert, MessageSquareWarning } from 'lucide-react';
import type { Token, Tokens } from 'marked';
import sanitizeHtml from 'sanitize-html';
import CopyCodeButton from '@/components/blog/CopyCodeButton';
import { headingLevel, inlineText, safeHref, safeImageSrc } from '@/lib/blog/content';
import { highlightCode, languageLabel, normalizeLanguage } from '@/lib/blog/highlight';

type HeadingToken = Tokens.Heading & { anchorId?: string };
type CodeToken = Tokens.Code & { highlighted?: string; language?: string };

// Raw HTML inside Markdown is allowed but reduced to harmless formatting.
const RAW_HTML_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'sub', 'sup', 'mark', 'kbd', 'code', 'span', 'div', 'a', 'ul', 'ol', 'li', 'hr', 'details', 'summary'],
  allowedAttributes: { a: ['href', 'title', 'target', 'rel'], '*': ['class'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  transformTags: { a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }) },
};

const CALLOUTS = {
  NOTE: { label: 'Note', Icon: Info, tone: 'border-[#0a66c2] bg-[#0a66c2]/[0.06] dark:border-[#3b82f6] dark:bg-[#3b82f6]/10', text: 'text-[#0a66c2] dark:text-[#60a5fa]' },
  TIP: { label: 'Tip', Icon: Lightbulb, tone: 'border-emerald-600 bg-emerald-600/[0.06] dark:border-emerald-500 dark:bg-emerald-500/10', text: 'text-emerald-700 dark:text-emerald-400' },
  IMPORTANT: { label: 'Important', Icon: MessageSquareWarning, tone: 'border-violet-600 bg-violet-600/[0.06] dark:border-violet-400 dark:bg-violet-400/10', text: 'text-violet-700 dark:text-violet-300' },
  WARNING: { label: 'Warning', Icon: AlertTriangle, tone: 'border-amber-500 bg-amber-500/[0.08] dark:border-amber-400 dark:bg-amber-400/10', text: 'text-amber-800 dark:text-amber-300' },
  CAUTION: { label: 'Caution', Icon: OctagonAlert, tone: 'border-red-600 bg-red-600/[0.06] dark:border-red-500 dark:bg-red-500/10', text: 'text-red-700 dark:text-red-400' },
} as const;
type CalloutKind = keyof typeof CALLOUTS;

/** Walks the token tree and highlights every fenced code block once. */
async function highlightAll(tokens: Token[]): Promise<void> {
  const jobs: Promise<void>[] = [];
  const visit = (list: Token[]) => {
    for (const token of list) {
      if (token.type === 'code') {
        const code = token as CodeToken;
        code.language = normalizeLanguage(code.lang);
        jobs.push(
          highlightCode(code.text, code.language)
            .then((html) => { code.highlighted = html; })
            .catch(() => { code.highlighted = undefined; })
        );
      }
      const nested = token as Tokens.Generic;
      if (Array.isArray(nested.tokens)) visit(nested.tokens as Token[]);
      if (token.type === 'list') (token as Tokens.List).items.forEach((item) => visit(item.tokens));
    }
  };
  visit(tokens);
  await Promise.all(jobs);
}

function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

function renderInline(tokens: Token[] | undefined, keyPrefix = 'i'): ReactNode[] {
  if (!tokens) return [];
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (token.type) {
      case 'strong':
        return <strong key={key}>{renderInline((token as Tokens.Strong).tokens, key)}</strong>;
      case 'em':
        return <em key={key}>{renderInline((token as Tokens.Em).tokens, key)}</em>;
      case 'del':
        return <del key={key}>{renderInline((token as Tokens.Del).tokens, key)}</del>;
      case 'codespan':
        return <code key={key}>{(token as Tokens.Codespan).text}</code>;
      case 'br':
        return <br key={key} />;
      case 'link': {
        const link = token as Tokens.Link;
        const href = safeHref(link.href);
        const children = renderInline(link.tokens, key);
        if (!href) return <span key={key}>{children}</span>;
        return isExternal(href) ? (
          <a key={key} href={href} title={link.title ?? undefined} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        ) : (
          <a key={key} href={href} title={link.title ?? undefined}>{children}</a>
        );
      }
      case 'image':
        return <ArticleImage key={key} token={token as Tokens.Image} inline />;
      case 'html':
        return (
          <span key={key} dangerouslySetInnerHTML={{ __html: sanitizeHtml((token as Tokens.HTML).text, RAW_HTML_OPTIONS) }} />
        );
      case 'text': {
        const text = token as Tokens.Text;
        return text.tokens ? <span key={key}>{renderInline(text.tokens, key)}</span> : text.text;
      }
      case 'escape':
        return (token as Tokens.Escape).text;
      default:
        return 'text' in token && typeof token.text === 'string' ? token.text : null;
    }
  });
}

function ArticleImage({ token, inline = false }: { token: Tokens.Image; inline?: boolean }) {
  const src = safeImageSrc(token.href);
  if (!src) return null;
  // Remote and inline images can't go through the optimizer without an allowlist.
  const unoptimized = !src.startsWith('/') || src.startsWith('/api/');
  const image = (
    <Image
      src={src}
      alt={token.text || ''}
      width={1600}
      height={900}
      sizes="(min-width: 768px) 68ch, 100vw"
      unoptimized={unoptimized}
      className="h-auto w-full rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900"
    />
  );
  if (inline) return image;
  return (
    <figure className="not-prose my-10">
      {image}
      {token.title && (
        <figcaption className="mt-3 text-center text-sm text-zinc-500 dark:text-zinc-400">{token.title}</figcaption>
      )}
    </figure>
  );
}

function CodeBlock({ token }: { token: CodeToken }) {
  const language = token.language ?? 'text';
  return (
    <figure className="not-prose group my-8 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#0d1117]">
      <figcaption className="flex h-10 items-center justify-between border-b border-zinc-200 bg-zinc-50 pl-4 pr-1.5 dark:border-zinc-800 dark:bg-zinc-900/60">
        <span className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wide text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
          {languageLabel(language)}
        </span>
        <CopyCodeButton code={token.text} />
      </figcaption>
      {token.highlighted ? (
        <div className="blog-code" dangerouslySetInnerHTML={{ __html: token.highlighted }} />
      ) : (
        <pre className="blog-code-plain"><code>{token.text}</code></pre>
      )}
    </figure>
  );
}

/** Detects GitHub-style "> [!NOTE]" callouts and strips the marker. */
function calloutKind(token: Tokens.Blockquote): CalloutKind | null {
  const first = token.tokens[0];
  if (!first || first.type !== 'paragraph') return null;
  const paragraph = first as Tokens.Paragraph;
  const lead = paragraph.tokens[0];
  if (!lead || lead.type !== 'text') return null;
  const match = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i.exec((lead as Tokens.Text).text);
  if (!match) return null;

  const rest = (lead as Tokens.Text).text.slice(match[0].length);
  const remaining = paragraph.tokens.slice(1);
  if (remaining[0]?.type === 'br') remaining.shift();
  paragraph.tokens = rest ? [{ ...(lead as Tokens.Text), text: rest, raw: rest, tokens: undefined }, ...remaining] : remaining;
  if (paragraph.tokens.length === 0) token.tokens = token.tokens.slice(1);
  return match[1].toUpperCase() as CalloutKind;
}

function Heading({ token }: { token: HeadingToken }) {
  const level = headingLevel(token.depth);
  const Tag = `h${level}` as const;
  const id = token.anchorId;
  return (
    <Tag id={id} className="group scroll-mt-28">
      {renderInline(token.tokens, id)}
      {id && (
        <a
          href={`#${id}`}
          aria-label={`Link to section: ${inlineText(token.tokens)}`}
          className="ml-2 inline-flex align-middle text-zinc-400 no-underline opacity-0 transition-opacity hover:text-[#0a66c2] focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Link2 className="h-4 w-4" aria-hidden />
        </a>
      )}
    </Tag>
  );
}

function renderBlocks(tokens: Token[], keyPrefix = 'b'): ReactNode[] {
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (token.type) {
      case 'space':
      case 'def':
        return null;
      case 'heading':
        return <Heading key={key} token={token as HeadingToken} />;
      case 'paragraph': {
        const paragraph = token as Tokens.Paragraph;
        const meaningful = paragraph.tokens.filter((child) => !(child.type === 'text' && !(child as Tokens.Text).text.trim()));
        // A paragraph holding only an image becomes a figure with an optional caption.
        if (meaningful.length === 1 && meaningful[0].type === 'image') {
          return <ArticleImage key={key} token={meaningful[0] as Tokens.Image} />;
        }
        return <p key={key}>{renderInline(paragraph.tokens, key)}</p>;
      }
      case 'text': {
        const text = token as Tokens.Text;
        return <span key={key}>{text.tokens ? renderInline(text.tokens, key) : text.text}</span>;
      }
      case 'code':
        return <CodeBlock key={key} token={token as CodeToken} />;
      case 'blockquote': {
        const quote = token as Tokens.Blockquote;
        const kind = calloutKind(quote);
        if (kind) {
          const { label, Icon, tone, text } = CALLOUTS[kind];
          return (
            <aside key={key} role="note" className={`not-prose my-8 rounded-r-lg border-l-2 px-5 py-4 ${tone}`}>
              <p className={`mb-1.5 flex items-center gap-2 text-sm font-semibold ${text}`}>
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </p>
              <div className="blog-callout text-[15px] leading-7 text-zinc-700 dark:text-zinc-300">
                {renderBlocks(quote.tokens, key)}
              </div>
            </aside>
          );
        }
        return <blockquote key={key}>{renderBlocks(quote.tokens, key)}</blockquote>;
      }
      case 'list': {
        const list = token as Tokens.List;
        const items = list.items.map((item, itemIndex) => (
          <li key={`${key}-${itemIndex}`} className={item.task ? 'blog-task' : undefined}>
            {item.task && (
              <input type="checkbox" checked={!!item.checked} readOnly disabled aria-label={item.checked ? 'Done' : 'Not done'} />
            )}
            {renderBlocks(item.tokens, `${key}-${itemIndex}`)}
          </li>
        ));
        if (list.ordered) {
          return <ol key={key} start={typeof list.start === 'number' && list.start !== 1 ? list.start : undefined}>{items}</ol>;
        }
        return <ul key={key}>{items}</ul>;
      }
      case 'table': {
        const table = token as Tokens.Table;
        const align = (value: Tokens.TableCell['align']) => (value ? { textAlign: value } : undefined);
        return (
          <div key={key} className="my-8 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
            <table className="!my-0">
              <thead>
                <tr>
                  {table.header.map((cell, cellIndex) => (
                    <th key={cellIndex} style={align(cell.align)}>{renderInline(cell.tokens, `${key}-h${cellIndex}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex} style={align(cell.align)}>{renderInline(cell.tokens, `${key}-${rowIndex}-${cellIndex}`)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      case 'hr':
        return <hr key={key} />;
      case 'html':
        return (
          <div key={key} dangerouslySetInnerHTML={{ __html: sanitizeHtml((token as Tokens.HTML).text, RAW_HTML_OPTIONS) }} />
        );
      default:
        return null;
    }
  });
}

/** Server Component: Markdown tokens to React, with server-side Shiki highlighting. */
export default async function ArticleBody({ tokens }: { tokens: Token[] }) {
  await highlightAll(tokens);
  return (
    <div className="blog-prose prose prose-zinc max-w-none dark:prose-invert">
      {renderBlocks(tokens)}
    </div>
  );
}
