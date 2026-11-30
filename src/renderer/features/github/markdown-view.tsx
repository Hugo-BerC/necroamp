import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { STRINGS } from '@renderer/app/strings/en';
import { useNecrogitStore } from './use-necrogit';
import { classifyLink, parseMarkdown, type Block, type Inline } from './markdown';
import { highlightCode, type HighlightedLine } from './highlight';
import type { LanguageId } from './language';
import styles from './necrogit.module.css';

const T = STRINGS.necrogit.viewer;

interface RenderContext {
  /** Repository directory of the document, for relative links. */
  readonly dir: string;
  readonly openUrl: (url: string) => void;
  readonly openFile: (path: string) => void;
  readonly openDir: (path: string) => void;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}

function InlineNodes({
  nodes,
  context,
}: {
  readonly nodes: readonly Inline[];
  readonly context: RenderContext;
}) {
  return (
    <>
      {nodes.map((node, index) => (
        <InlineNode key={index} node={node} context={context} />
      ))}
    </>
  );
}

function LinkButton({
  label,
  title,
  onActivate,
  kind,
}: {
  readonly label: ReactNode;
  readonly title: string;
  readonly onActivate: () => void;
  readonly kind: 'external' | 'repo';
}) {
  return (
    // A button with the link role: it never navigates the window. The action is routed by the store.
    <button
      type="button"
      role="link"
      className={styles.mdLink}
      title={title}
      data-link-kind={kind}
      onClick={onActivate}
    >
      {label}
    </button>
  );
}

function InlineNode({ node, context }: { readonly node: Inline; readonly context: RenderContext }) {
  switch (node.type) {
    case 'text':
      return <>{node.text}</>;
    case 'code':
      return <code className={styles.mdCode}>{node.text}</code>;
    case 'br':
      return <br />;
    case 'strong':
      return (
        <strong>
          <InlineNodes nodes={node.children} context={context} />
        </strong>
      );
    case 'em':
      return (
        <em>
          <InlineNodes nodes={node.children} context={context} />
        </em>
      );
    case 'del':
      return (
        <del>
          <InlineNodes nodes={node.children} context={context} />
        </del>
      );
    case 'link': {
      const target = classifyLink(node.href, context.dir);
      const label = <InlineNodes nodes={node.children} context={context} />;
      switch (target.kind) {
        case 'external':
          return (
            <LinkButton
              kind="external"
              title={target.url}
              label={
                <>
                  {label} <span className={styles.mdHost}>({hostOf(target.url)})</span>
                </>
              }
              onActivate={() => {
                context.openUrl(target.url);
              }}
            />
          );
        case 'repo-file':
          return (
            <LinkButton
              kind="repo"
              title={target.path}
              label={label}
              onActivate={() => {
                context.openFile(target.path);
              }}
            />
          );
        case 'repo-dir':
          return (
            <LinkButton
              kind="repo"
              title={target.path === '' ? '/' : target.path}
              label={label}
              onActivate={() => {
                context.openDir(target.path);
              }}
            />
          );
        case 'inert':
          return <span className={styles.mdInert}>{label}</span>;
      }
      return null;
    }
    case 'image': {
      // Images are never loaded: no automatic network access, no tracking pixels.
      const target = classifyLink(node.href, context.dir);
      const text = T.imageAlt(node.alt);
      return target.kind === 'external' ? (
        <LinkButton
          kind="external"
          title={target.url}
          label={text}
          onActivate={() => {
            context.openUrl(target.url);
          }}
        />
      ) : (
        <span className={styles.mdInert} data-part="necrogit-image">
          {text}
        </span>
      );
    }
  }
}

function CodeBlock({ language, text }: { readonly language: LanguageId; readonly text: string }) {
  const [lines, setLines] = useState<readonly HighlightedLine[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    void highlightCode(text, language).then((result) => {
      if (!cancelled) setLines(result);
    });
    return () => {
      cancelled = true;
    };
  }, [text, language]);
  return (
    <pre className={styles.mdPre}>
      <code>
        {lines === null
          ? text
          : lines.map((line, index) => (
              <span key={index} className={styles.mdCodeLine}>
                {line.map((token, tokenIndex) => (
                  <span key={tokenIndex} data-tok={token.kind ?? undefined}>
                    {token.text}
                  </span>
                ))}
              </span>
            ))}
      </code>
    </pre>
  );
}

function BlockNodes({
  blocks,
  context,
}: {
  readonly blocks: readonly Block[];
  readonly context: RenderContext;
}) {
  return (
    <>
      {blocks.map((block, index) => (
        <BlockNode key={index} block={block} context={context} />
      ))}
    </>
  );
}

const HEADINGS = { 1: 'h3', 2: 'h4', 3: 'h5', 4: 'h6', 5: 'h6', 6: 'h6' } as const;

function BlockNode({ block, context }: { readonly block: Block; readonly context: RenderContext }) {
  switch (block.type) {
    case 'heading': {
      const Tag = HEADINGS[block.depth];
      return (
        <Tag className={styles.mdHeading} data-depth={block.depth}>
          <InlineNodes nodes={block.children} context={context} />
        </Tag>
      );
    }
    case 'paragraph':
      return (
        <p className={styles.mdParagraph}>
          <InlineNodes nodes={block.children} context={context} />
        </p>
      );
    case 'code':
      return <CodeBlock language={block.language} text={block.text} />;
    case 'rule':
      return <hr className={styles.mdRule} />;
    case 'quote':
      return (
        <blockquote className={styles.mdQuote}>
          <BlockNodes blocks={block.blocks} context={context} />
        </blockquote>
      );
    case 'list': {
      const items = block.items.map((item, index) => (
        <li key={index} data-task={item.checked === null ? undefined : 'true'}>
          {item.checked === null ? null : (
            <input
              type="checkbox"
              checked={item.checked}
              disabled
              readOnly
              aria-label={item.checked ? 'Done' : 'Not done'}
            />
          )}
          <BlockNodes blocks={item.blocks} context={context} />
        </li>
      ));
      return block.ordered ? (
        <ol start={block.start} className={styles.mdList}>
          {items}
        </ol>
      ) : (
        <ul className={styles.mdList}>{items}</ul>
      );
    }
    case 'table':
      return (
        <div
          className={styles.mdTableWrap}
          role="region"
          aria-label="Table"
          // The table scrolls sideways, so keyboard users must be able to focus it.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
        >
          <table className={styles.mdTable}>
            <thead>
              <tr>
                {block.header.map((cell, index) => (
                  <th key={index} scope="col" data-align={block.align[index] ?? undefined}>
                    <InlineNodes nodes={cell} context={context} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, index) => (
                    <td key={index} data-align={block.align[index] ?? undefined}>
                      <InlineNodes nodes={cell} context={context} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

export interface MarkdownViewProps {
  readonly source: string;
  /** Repository directory of the document (`''` for the root). */
  readonly dir: string;
}

/**
 * Renders Markdown from a repository as React elements from a fixed set. There is no HTML string,
 * no `dangerouslySetInnerHTML`, no image loading and no navigation except through the store.
 */
export function MarkdownView({ source, dir }: MarkdownViewProps) {
  const store = useNecrogitStore();
  const document = useMemo(() => parseMarkdown(source), [source]);
  const context = useMemo<RenderContext>(
    () => ({
      dir,
      openUrl: (url) => {
        void store.getState().openLink({ kind: 'url', url });
      },
      openFile: (path) => {
        void store.getState().openFile(path);
      },
      openDir: (path) => {
        void store.getState().focusDir(path);
      },
    }),
    [store, dir],
  );
  return (
    <div className={styles.markdown} data-part="necrogit-markdown">
      <BlockNodes blocks={document.blocks} context={context} />
      {document.truncated ? <p className={styles.state}>{T.truncatedMarkdown}</p> : null}
    </div>
  );
}
